export type LogSeverity = 'INFO' | 'WARNING' | 'ERROR';

export interface StructuredLogEntry {
  severity: LogSeverity;
  timestamp: string;
  scope: string;
  message: string;
  method?: string;
  route?: string;
  statusCode?: number;
  durationMs?: number;
  code?: string;
}

export function redactServerLogText(raw: string): string {
  return raw
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted-email]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [redacted]')
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[redacted-key]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 500);
}

export function formatStructuredLog(
  severity: LogSeverity,
  scope: string,
  message: string,
  meta?: Omit<StructuredLogEntry, 'severity' | 'timestamp' | 'scope' | 'message'>,
): StructuredLogEntry {
  const entry: StructuredLogEntry = {
    severity,
    timestamp: new Date().toISOString(),
    scope: scope.slice(0, 64),
    message: redactServerLogText(message) || 'Server event',
  };
  if (meta?.method) entry.method = meta.method.slice(0, 12);
  if (meta?.route) entry.route = meta.route.slice(0, 160);
  if (typeof meta?.statusCode === 'number' && Number.isFinite(meta.statusCode)) {
    entry.statusCode = meta.statusCode;
  }
  if (typeof meta?.durationMs === 'number' && Number.isFinite(meta.durationMs)) {
    entry.durationMs = Math.round(meta.durationMs);
  }
  if (meta?.code) entry.code = meta.code.slice(0, 80);
  return entry;
}

export const serverLogger = {
  info(
    scope: string,
    message: string,
    meta?: Omit<StructuredLogEntry, 'severity' | 'timestamp' | 'scope' | 'message'>,
  ): void {
    console.log(JSON.stringify(formatStructuredLog('INFO', scope, message, meta)));
  },
  warn(
    scope: string,
    message: string,
    meta?: Omit<StructuredLogEntry, 'severity' | 'timestamp' | 'scope' | 'message'>,
  ): void {
    console.warn(JSON.stringify(formatStructuredLog('WARNING', scope, message, meta)));
  },
  error(
    scope: string,
    message: string,
    meta?: Omit<StructuredLogEntry, 'severity' | 'timestamp' | 'scope' | 'message'>,
  ): void {
    console.error(JSON.stringify(formatStructuredLog('ERROR', scope, message, meta)));
  },
};
