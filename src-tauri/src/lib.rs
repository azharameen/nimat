mod desktop_oauth;

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager, WindowEvent,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

pub(crate) fn focus_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

#[tauri::command]
fn update_tray_countdown(app: tauri::AppHandle, tooltip: String) {
    if let Some(tray) = app.tray_by_id("main-tray") {
        let clean: String = tooltip.chars().take(120).collect();
        let _ = tray.set_tooltip(Some(clean));
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            update_tray_countdown,
            desktop_oauth::start_google_oauth_pkce
        ])
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        focus_main_window(app);
                    }
                })
                .build(),
        )
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    let _ = window.hide();
                    api.prevent_close();
                }
            }
        })
        .setup(|app| {
            let show_item = MenuItem::with_id(app, "show", "Open Nimat", true, None::<&str>)?;
            let masjid_quiet_item = MenuItem::with_id(
                app,
                "masjid_quiet",
                "Toggle Masjid Quiet (45m)",
                true,
                None::<&str>,
            )?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &masjid_quiet_item, &quit_item])?;

            let mut tray = TrayIconBuilder::with_id("main-tray")
                .menu(&menu)
                .tooltip("Nimat - Live with Islam")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => focus_main_window(app),
                    "masjid_quiet" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.eval(
                                "window.dispatchEvent(new CustomEvent('nimat-masjid-quiet-toggle'));",
                            );
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        focus_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray = tray.icon(icon);
            }

            tray.build(app)?;

            // Register global quick-open shortcut (Ctrl+Shift+N / Cmd+Shift+N); non-fatal if taken
            let _ = app.global_shortcut().register("CmdOrCtrl+Shift+N");
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Nimat desktop application");
}
