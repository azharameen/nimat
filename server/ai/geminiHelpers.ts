import { ThinkingLevel } from '@google/genai';

export const DEFAULT_PRIMARY_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_FALLBACK_MODEL = 'gemini-4-hydrogen';

const DEPRECATED_GEMINI_MODEL_RE = /^(gemini-1\.5-|gemini-2\.0-|gemini-pro$)/i;
const VALID_GEMINI_MODEL_RE = /^gemini-[a-z0-9.-]+$/i;

export interface ScholarAttemptPlan {
  model: string;
  thinkingLevel?: ThinkingLevel;
  firstChunkTimeoutMs: number;
  backoffBeforeMs?: number;
}

export const SCHOLAR_ATTEMPT_PLAN: ReadonlyArray<ScholarAttemptPlan> = [
  {
    model: DEFAULT_PRIMARY_MODEL,
    thinkingLevel: ThinkingLevel.MINIMAL,
    firstChunkTimeoutMs: 18_000,
  },
  {
    model: DEFAULT_FALLBACK_MODEL,
    thinkingLevel: ThinkingLevel.LOW,
    firstChunkTimeoutMs: 18_000,
  },
  {
    model: DEFAULT_PRIMARY_MODEL,
    thinkingLevel: ThinkingLevel.LOW,
    firstChunkTimeoutMs: 24_000,
    backoffBeforeMs: 1_200,
  },
];

export function sanitizeGeminiModel(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || DEPRECATED_GEMINI_MODEL_RE.test(trimmed) || !VALID_GEMINI_MODEL_RE.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

export function resolveThinkingLevelForModel(
  model: string,
  requested?: unknown,
): ThinkingLevel | undefined {
  const upper = typeof requested === 'string' ? requested.trim().toUpperCase() : '';
  const parsed =
    upper === 'MINIMAL'
      ? ThinkingLevel.MINIMAL
      : upper === 'LOW'
        ? ThinkingLevel.LOW
        : upper === 'MEDIUM'
          ? ThinkingLevel.MEDIUM
          : upper === 'HIGH'
            ? ThinkingLevel.HIGH
            : undefined;

  if (model === 'gemini-3.5-flash-lite') {
    return parsed ?? ThinkingLevel.MINIMAL;
  }

  if (/^gemini-4-/i.test(model)) {
    // Gemini 4 models do not support MINIMAL thinking; promote MINIMAL to LOW.
    if (!parsed || parsed === ThinkingLevel.MINIMAL) {
      return ThinkingLevel.LOW;
    }
    return parsed;
  }

  if (/^gemini-3[.-]/i.test(model)) {
    return parsed ?? ThinkingLevel.LOW;
  }

  return undefined;
}

export function extractErrorStatus(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null) {
    if ('status' in error) {
      const n = Number((error as { status?: unknown }).status);
      if (Number.isFinite(n) && n > 0) return n;
    }
    if ('code' in error) {
      const n = Number((error as { code?: unknown }).code);
      if (Number.isFinite(n) && n >= 100 && n < 600) return n;
    }
  }
  return undefined;
}

export function summarizeUpstreamError(error: unknown, fallback = 'Unknown upstream error'): string {
  const raw = error instanceof Error ? error.message : String(error ?? fallback);
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { code?: unknown; status?: unknown; message?: unknown };
      };
      if (parsed && typeof parsed === 'object' && parsed.error) {
        const code = parsed.error.code ? String(parsed.error.code) : '';
        const status = typeof parsed.error.status === 'string' ? parsed.error.status : '';
        const message =
          typeof parsed.error.message === 'string'
            ? parsed.error.message.replace(/\s+/g, ' ').trim()
            : '';
        const summary = [code, status, message].filter(Boolean).join(' ').slice(0, 260);
        if (summary) return summary;
      }
    } catch {
      // Fall through to whitespace-collapsed raw string
    }
  }

  return trimmed.replace(/\s+/g, ' ').slice(0, 260);
}

export function isRetryableGeminiError(error: unknown): boolean {
  const status = extractErrorStatus(error);
  if (
    status === 400 ||
    status === 404 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  ) {
    return true;
  }
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return (
    msg === 'REQUEST_TIMEOUT' ||
    msg === 'EMPTY_RESPONSE' ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('fetch failed')
  );
}

export function sleepWithSignal(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('CLIENT_ABORTED'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('CLIENT_ABORTED'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  onTimeout?: () => void,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      onTimeout?.();
      reject(new Error('REQUEST_TIMEOUT'));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export function buildAttemptPlan(
  preferredModel?: unknown,
  preferredThinking?: unknown,
  preferredFallback?: unknown,
): ScholarAttemptPlan[] {
  const primaryModel = sanitizeGeminiModel(preferredModel, DEFAULT_PRIMARY_MODEL);
  const fallbackModel = sanitizeGeminiModel(
    preferredFallback,
    primaryModel === DEFAULT_FALLBACK_MODEL ? DEFAULT_PRIMARY_MODEL : DEFAULT_FALLBACK_MODEL,
  );

  const candidates: ScholarAttemptPlan[] = [
    {
      model: primaryModel,
      thinkingLevel: resolveThinkingLevelForModel(primaryModel, preferredThinking),
      firstChunkTimeoutMs: 18_000,
    },
    {
      model: fallbackModel,
      thinkingLevel: resolveThinkingLevelForModel(fallbackModel, preferredThinking),
      firstChunkTimeoutMs: 18_000,
    },
    ...SCHOLAR_ATTEMPT_PLAN,
  ];

  const deduped: ScholarAttemptPlan[] = [];
  const seen = new Set<string>();
  for (const plan of candidates) {
    const key = `${plan.model}:${plan.thinkingLevel ?? 'default'}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(plan);
    }
  }
  return deduped;
}
