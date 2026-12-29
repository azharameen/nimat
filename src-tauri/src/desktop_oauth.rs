use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::{
    io::{Read, Write},
    net::{TcpListener, TcpStream},
    thread,
    time::{Duration, Instant},
};
use tauri_plugin_opener::OpenerExt;
use url::Url;

const GOOGLE_AUTH_ENDPOINT: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT: &str = "https://oauth2.googleapis.com/token";
const CALLBACK_PATH: &str = "/callback";
const OAUTH_TIMEOUT: Duration = Duration::from_secs(180);
const HTTP_CLIENT_TIMEOUT: Duration = Duration::from_secs(15);
const MAX_REQUEST_BYTES: usize = 8192;

#[derive(Debug, Deserialize)]
struct GoogleTokenResponse {
    id_token: Option<String>,
    error: Option<String>,
    error_description: Option<String>,
}

fn generate_random_base64url(num_bytes: usize) -> Result<String, String> {
    let mut bytes = vec![0u8; num_bytes];
    getrandom::getrandom(&mut bytes)
        .map_err(|err| format!("Failed to generate cryptographic random bytes: {err}"))?;
    Ok(URL_SAFE_NO_PAD.encode(bytes))
}

fn compute_pkce_challenge(verifier: &str) -> String {
    let digest = Sha256::digest(verifier.as_bytes());
    URL_SAFE_NO_PAD.encode(digest)
}

fn constant_time_eq(a: &str, b: &str) -> bool {
    let a_bytes = a.as_bytes();
    let b_bytes = b.as_bytes();
    if a_bytes.len() != b_bytes.len() {
        return false;
    }
    let mut diff: u8 = 0;
    for (&x, &y) in a_bytes.iter().zip(b_bytes.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn is_valid_google_client_id(client_id: &str) -> bool {
    let trimmed = client_id.trim();
    if trimmed.is_empty() || trimmed.len() > 256 {
        return false;
    }
    trimmed.ends_with(".apps.googleusercontent.com")
        && trimmed
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'.' || b == b'_')
}

fn resolve_optional_desktop_client_secret() -> Option<String> {
    if let Ok(runtime_secret) = std::env::var("NIMAT_DESKTOP_GOOGLE_CLIENT_SECRET") {
        let trimmed = runtime_secret.trim().to_string();
        if !trimmed.is_empty() {
            return Some(trimmed);
        }
    }
    if let Some(build_secret) = option_env!("NIMAT_DESKTOP_GOOGLE_CLIENT_SECRET") {
        let trimmed = build_secret.trim().to_string();
        if !trimmed.is_empty() {
            return Some(trimmed);
        }
    }
    None
}

fn static_callback_html(title: &str, heading: &str, body: &str) -> String {
    format!(
        r#"<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>{title}</title>
<style>
  body {{ margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
    background:#F7EFDB; color:#241D14; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; }}
  main {{ max-width:420px; margin:24px; padding:32px; background:#FFFDF7;
    border:1px solid #E2D5B8; border-radius:16px; text-align:center;
    box-shadow:0 8px 24px rgba(36,29,20,0.06); }}
  .badge {{ display:inline-block; margin-bottom:12px; padding:4px 12px; border-radius:999px;
    background:#E6F2EE; color:#1B5E4B; font-size:12px; font-weight:600; letter-spacing:0.04em; }}
  h1 {{ margin:0 0 10px; font-size:20px; font-weight:600; }}
  p {{ margin:0; font-size:14px; line-height:1.55; color:#5C5142; }}
</style>
</head>
<body>
<main>
  <span class="badge">Nimat</span>
  <h1>{heading}</h1>
  <p>{body}</p>
</main>
</body>
</html>"#
    )
}

fn write_http_response(stream: &mut TcpStream, status_line: &str, body: &str) {
    let response = format!(
        "HTTP/1.1 {status_line}\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{body}",
        body.len()
    );
    let _ = stream.write_all(response.as_bytes());
    let _ = stream.flush();
}

fn exchange_code_for_id_token(
    client_id: &str,
    code: &str,
    code_verifier: &str,
    redirect_uri: &str,
) -> Result<String, String> {
    let http = reqwest::blocking::Client::builder()
        .timeout(HTTP_CLIENT_TIMEOUT)
        .build()
        .map_err(|err| format!("Failed to initialize HTTPS client: {err}"))?;

    let mut form_fields: Vec<(&str, String)> = vec![
        ("client_id", client_id.to_string()),
        ("code", code.to_string()),
        ("code_verifier", code_verifier.to_string()),
        ("redirect_uri", redirect_uri.to_string()),
        ("grant_type", "authorization_code".to_string()),
    ];
    if let Some(secret) = resolve_optional_desktop_client_secret() {
        form_fields.push(("client_secret", secret));
    }

    let resp = http
        .post(GOOGLE_TOKEN_ENDPOINT)
        .form(&form_fields)
        .send()
        .map_err(|err| format!("Network error exchanging Google OAuth code: {err}"))?;

    let status = resp.status();
    let raw_body = resp
        .text()
        .map_err(|err| format!("Failed to read Google OAuth token response: {err}"))?;

    let parsed: GoogleTokenResponse = serde_json::from_str(&raw_body)
        .map_err(|_| format!("Google OAuth token endpoint returned HTTP {status} with unexpected JSON."))?;

    if !status.is_success() || parsed.error.is_some() {
        let err_code = parsed.error.unwrap_or_else(|| status.to_string());
        let err_desc = parsed.error_description.unwrap_or_default();
        if err_desc.to_ascii_lowercase().contains("client_secret is missing") {
            return Err(
                "OAUTH_CLIENT_SECRET_MISSING: Google's token endpoint requested client_secret for this Desktop OAuth client. Provide NIMAT_DESKTOP_GOOGLE_CLIENT_SECRET at build time or recreate a PKCE-compatible Desktop App OAuth client."
                    .to_string(),
            );
        }
        return Err(if err_desc.is_empty() {
            format!("Google OAuth token exchange failed ({err_code}).")
        } else {
            format!("Google OAuth token exchange failed ({err_code}): {err_desc}")
        });
    }

    parsed
        .id_token
        .filter(|t| !t.trim().is_empty())
        .ok_or_else(|| "Google OAuth token response did not include an id_token.".to_string())
}

fn read_callback_request_target(stream: &mut TcpStream) -> Option<String> {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
    let mut buf = [0u8; MAX_REQUEST_BYTES];
    let n = stream.read(&mut buf).ok()?;
    if n == 0 {
        return None;
    }
    let request = String::from_utf8_lossy(&buf[..n]);
    let first_line = request.lines().next()?;
    let mut parts = first_line.split_whitespace();
    let method = parts.next()?;
    let target = parts.next()?;
    if method != "GET" {
        return None;
    }
    Some(target.to_string())
}

fn run_loopback_oauth(app: tauri::AppHandle, client_id: String) -> Result<String, String> {
    let code_verifier = generate_random_base64url(32)?;
    let code_challenge = compute_pkce_challenge(&code_verifier);
    let expected_state = generate_random_base64url(24)?;

    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|err| format!("Failed to start local sign-in callback listener: {err}"))?;
    let port = listener
        .local_addr()
        .map_err(|err| format!("Failed to read local callback port: {err}"))?
        .port();
    listener
        .set_nonblocking(true)
        .map_err(|err| format!("Failed to configure local callback listener: {err}"))?;

    let redirect_uri = format!("http://127.0.0.1:{port}{CALLBACK_PATH}");
    let auth_url = Url::parse_with_params(
        GOOGLE_AUTH_ENDPOINT,
        &[
            ("client_id", client_id.as_str()),
            ("redirect_uri", redirect_uri.as_str()),
            ("response_type", "code"),
            ("scope", "openid email profile"),
            ("code_challenge", code_challenge.as_str()),
            ("code_challenge_method", "S256"),
            ("state", expected_state.as_str()),
            ("prompt", "select_account"),
        ],
    )
    .map_err(|err| format!("Failed to construct Google OAuth URL: {err}"))?;

    app.opener()
        .open_url(auth_url.as_str(), None::<&str>)
        .map_err(|err| format!("Failed to open system browser for Google Sign-In: {err}"))?;

    let deadline = Instant::now() + OAUTH_TIMEOUT;

    loop {
        if Instant::now() >= deadline {
            return Err(
                "OAUTH_TIMEOUT: Google Sign-In timed out waiting for the browser callback."
                    .to_string(),
            );
        }

        match listener.accept() {
            Ok((mut stream, _addr)) => {
                let Some(target) = read_callback_request_target(&mut stream) else {
                    write_http_response(
                        &mut stream,
                        "400 Bad Request",
                        &static_callback_html(
                            "Invalid request",
                            "Sign-in request was invalid",
                            "Please return to Nimat and try signing in again.",
                        ),
                    );
                    continue;
                };

                let parsed_url = match Url::parse(&format!("http://127.0.0.1:{port}{target}")) {
                    Ok(u) => u,
                    Err(_) => {
                        write_http_response(
                            &mut stream,
                            "400 Bad Request",
                            &static_callback_html(
                                "Invalid callback",
                                "Sign-in callback could not be read",
                                "Please return to Nimat and try signing in again.",
                            ),
                        );
                        continue;
                    }
                };

                if parsed_url.path() != CALLBACK_PATH {
                    write_http_response(&mut stream, "404 Not Found", "Not found");
                    continue;
                }

                let mut returned_state: Option<String> = None;
                let mut returned_code: Option<String> = None;
                let mut returned_error: Option<String> = None;
                for (key, value) in parsed_url.query_pairs() {
                    match key.as_ref() {
                        "state" => returned_state = Some(value.into_owned()),
                        "code" => returned_code = Some(value.into_owned()),
                        "error" => returned_error = Some(value.into_owned()),
                        _ => {}
                    }
                }

                let state_ok = returned_state
                    .as_deref()
                    .map(|s| constant_time_eq(s, &expected_state))
                    .unwrap_or(false);

                if !state_ok {
                    write_http_response(
                        &mut stream,
                        "400 Bad Request",
                        &static_callback_html(
                            "Security check failed",
                            "Sign-in verification failed",
                            "The browser callback state did not match. Return to Nimat and start sign-in again.",
                        ),
                    );
                    crate::focus_main_window(&app);
                    return Err("Google Sign-In state verification failed (CSRF check).".to_string());
                }

                if let Some(err_code) = returned_error {
                    let is_cancelled = err_code == "access_denied";
                    write_http_response(
                        &mut stream,
                        "200 OK",
                        &static_callback_html(
                            "Sign-in cancelled",
                            if is_cancelled {
                                "Sign-in was cancelled"
                            } else {
                                "Sign-in could not be completed"
                            },
                            "You may close this browser tab and return to Nimat.",
                        ),
                    );
                    crate::focus_main_window(&app);
                    return Err(if is_cancelled {
                        "OAUTH_CANCELLED: Google Sign-In was cancelled in the browser.".to_string()
                    } else {
                        format!("Google Sign-In failed in the browser ({err_code}).")
                    });
                }

                let Some(code) = returned_code.filter(|c| !c.trim().is_empty()) else {
                    write_http_response(
                        &mut stream,
                        "400 Bad Request",
                        &static_callback_html(
                            "Missing authorization code",
                            "Sign-in could not be completed",
                            "Google did not return an authorization code. Please return to Nimat and try again.",
                        ),
                    );
                    crate::focus_main_window(&app);
                    return Err("Google OAuth callback did not contain an authorization code.".to_string());
                };

                match exchange_code_for_id_token(&client_id, &code, &code_verifier, &redirect_uri) {
                    Ok(id_token) => {
                        write_http_response(
                            &mut stream,
                            "200 OK",
                            &static_callback_html(
                                "Signed in to Nimat",
                                "You're signed in to Nimat",
                                "Authentication succeeded. You may close this tab and return to the Nimat desktop app.",
                            ),
                        );
                        crate::focus_main_window(&app);
                        return Ok(id_token);
                    }
                    Err(err_msg) => {
                        write_http_response(
                            &mut stream,
                            "500 Internal Server Error",
                            &static_callback_html(
                                "Sign-in failed",
                                "Could not finish signing in",
                                "Please return to Nimat for details and try again.",
                            ),
                        );
                        crate::focus_main_window(&app);
                        return Err(err_msg);
                    }
                }
            }
            Err(err) if err.kind() == std::io::ErrorKind::WouldBlock => {
                thread::sleep(Duration::from_millis(80));
            }
            Err(err) => {
                return Err(format!("Local OAuth callback listener error: {err}"));
            }
        }
    }
}

#[tauri::command]
pub async fn start_google_oauth_pkce(
    app: tauri::AppHandle,
    client_id: String,
) -> Result<String, String> {
    let trimmed = client_id.trim().to_string();
    if !is_valid_google_client_id(&trimmed) {
        return Err(
            "OAUTH_CONFIG_MISSING: Configure a valid Google Cloud Desktop App OAuth Client ID (VITE_DESKTOP_GOOGLE_CLIENT_ID)."
                .to_string(),
        );
    }

    tauri::async_runtime::spawn_blocking(move || run_loopback_oauth(app, trimmed))
        .await
        .map_err(|err| format!("Desktop OAuth worker failed: {err}"))?
}
