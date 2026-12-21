function readViteApiBaseUrl(): string {
  try {
    if (typeof import.meta !== 'undefined' && import.meta && 'env' in import.meta) {
      const env = (import.meta as { env?: { VITE_API_BASE_URL?: unknown } }).env;
      if (env && typeof env.VITE_API_BASE_URL === 'string') {
        return env.VITE_API_BASE_URL.trim();
      }
    }
  } catch {
    // Node/CommonJS fallback
  }
  return '';
}

export function resolveApiUrl(baseUrl: string, path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const trimmedBase = baseUrl.trim().replace(/\/+$/, '');
  if (!trimmedBase) {
    return normalizedPath;
  }
  return `${trimmedBase}${normalizedPath}`;
}

export function getApiUrl(path: string): string {
  return resolveApiUrl(readViteApiBaseUrl(), path);
}
