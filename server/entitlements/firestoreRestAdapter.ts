const UPSTREAM_FETCH_TIMEOUT_MS = 8_000;

export type FirestoreRestValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreRestValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreRestValue> } };

export function decodeFirestoreValue(val: FirestoreRestValue | undefined): unknown {
  if (!val || typeof val !== 'object') return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return val.stringValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    const items = val.arrayValue?.values ?? [];
    return items.map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields ?? {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
}

export function decodeFirestoreDocument(docJson: {
  fields?: Record<string, FirestoreRestValue>;
}): Record<string, unknown> {
  const fields = docJson.fields ?? {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

export function summarizeFirestoreRestError(status: number, body: string): string {
  const trimmed = body.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { status?: unknown; message?: unknown };
      };
      if (parsed?.error) {
        const errStatus = typeof parsed.error.status === 'string' ? parsed.error.status : '';
        const errMsg =
          typeof parsed.error.message === 'string'
            ? parsed.error.message.replace(/\s+/g, ' ').trim()
            : '';
        const joined = [errStatus, errMsg].filter(Boolean).join(': ').slice(0, 220);
        if (joined) return `HTTP ${status} ${joined}`;
      }
    } catch {
      // Fall through to collapsed text
    }
  }
  const flat = trimmed.replace(/\s+/g, ' ').slice(0, 220);
  return flat ? `HTTP ${status} ${flat}` : `HTTP ${status}`;
}

export function createFirestoreDocReader(firestoreBase: string) {
  return async function getFirestoreDoc(
    docPath: string,
    idToken?: string,
  ): Promise<Record<string, unknown> | null> {
    const headers: Record<string, string> = {};
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
    const resp = await fetch(`${firestoreBase}/${docPath}`, {
      headers,
      signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS),
    });
    if (resp.status === 404) {
      return null;
    }
    if (!resp.ok) {
      throw new Error(`Firestore REST GET ${docPath} failed (${resp.status})`);
    }
    const json = (await resp.json()) as { fields?: Record<string, FirestoreRestValue> };
    return decodeFirestoreDocument(json);
  };
}
