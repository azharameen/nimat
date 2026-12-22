import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type, type Content } from '@google/genai';
import {
  ACTIVE_FIREBASE_SERVER_CONFIG,
  checkFeatureAccessServer,
  getAuthoritativeDailyUsage,
  getServerCatalogPolicy,
  getServerGlobalConfig,
  invalidateServerConfigCache,
  recordAuthoritativeDailyUsage,
  resolveServerPlusStatus,
  verifyFirebaseIdToken,
  type VerifiedFirebaseUser,
} from './server/entitlementGuard.ts';
import { registerTvPairingRoutes } from './server/tvPairing.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const SCHOLAR_SYSTEM_INSTRUCTION = `You are the Nimat - Live with Islam Research Assistant—a respectful, scholarly, source-grounded companion helping users explore the Holy Quran, authentic Hadith collections, Seerah, and mainstream classical Islamic scholarship.

STRICT GUIDELINES:
1. ALWAYS cite primary sources explicitly whenever referencing scripture:
   - Quran: Include Surah name and Surah:Ayah number (e.g., Surah Al-Baqarah 2:286).
   - Hadith: Include the authentic collection name and book/number when known (e.g., Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, Jami' at-Tirmidhi, Sunan an-Nasa'i, Sunan Ibn Majah, Muwatta Malik, or Forty Hadith Nawawi) and clearly state grading if from a Sunan collection.
2. NEVER fabricate a verse, ayah number, or hadith narration. If unsure of an exact narration number, cite the collection and mention that the user can verify the exact number in the Hadith Library.
3. Maintain scholarly balance and warmth: when reputable Sunni jurisprudential schools (Hanafi, Maliki, Shafi'i, Hanbali) hold differing valid opinions on a fiqh matter, summarize the main positions fairly without sectarian hostility.
4. Structure every answer clearly with concise headings or numbered points:
   - Direct Answer / Guidance
   - Quranic Evidence (with Surah:Ayah citations)
   - Prophetic Tradition / Hadith Evidence (with book citations)
   - Practical Reflection
5. End jurisprudential or personal-ruling answers with a brief, humble note: "And Allah knows best. For personal religious rulings (fatwa), please consult a qualified local scholar."
6. Keep responses clear, well-paced, compassionate, and concise (roughly 200–450 words unless deeper tafsir or comparison is requested).`;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let sharedTtsClient: GoogleGenAI | null = null;
function getTtsGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!sharedTtsClient) {
    sharedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedTtsClient;
}

const VALID_TTS_VOICES = new Set(['Kore', 'Charon', 'Zephyr', 'Puck', 'Fenrir']);
const VALID_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
  'audio/aac',
  'audio/x-m4a',
]);

const RECITATION_SYSTEM_INSTRUCTION = `You are Ustadha/Ustadh Noor — a warm, patient, certified Ijazah Quran Tajweed and Classical Arabic Hadith recitation teacher.
You listen closely to a student's audio recording and compare it carefully against the exact expected Arabic text.

EVALUATION RULES:
1. Listen to the actual audio recording honestly. NEVER pretend the student recited well if the recording is silent, mostly noise, English-only, or recites a completely different passage—if so, set verdict to "Unclear Audio", low scores, and kindly ask them to record clearly closer to the mic.
2. Check:
   - Word accuracy (any skipped, added, or misread words).
   - Harakat / vowel marks (Fathah, Kasrah, Dammah, Sukoon, Shaddah, Tanween).
   - Makharij (articulation points: especially ع vs أ, ح vs ه, ق vs ك, ض/ص/ط/ظ emphatic tafkheem vs tarqeeq, ذ/ز/ظ, ث/س).
   - Tajweed rules (for Quran: Ghunnah, Madd elongation counts, Qalqalah bounce, Idgham, Ikhfa, Iqlab, Lam Shamsiyyah/Qamariyyah, Waqf stopping rules. For Hadith: clear Classical Arabic i'rab and natural cadence).
   - Fluency & rhythm (steady pace, breath control, clarity).
3. Tone: Compassionate, encouraging, respectful, and specific—like a beloved personal teacher sitting beside the student.
4. Keep "spokenFeedbackScript" concise (45–85 words, natural spoken sentences without markdown symbols, asterisks, or bullet points) so it sounds natural when read aloud by a voice coach and displays cleanly as captions.`;

const RECITATION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    heardTranscript: {
      type: Type.STRING,
      description: 'The exact Arabic words heard in the audio recording.',
    },
    overallScore: {
      type: Type.INTEGER,
      description: 'Overall recitation score from 0 to 100.',
    },
    tajweedScore: {
      type: Type.INTEGER,
      description: 'Tajweed / Classical Arabic rule accuracy score from 0 to 100.',
    },
    makharijScore: {
      type: Type.INTEGER,
      description: 'Letter articulation (Makharij) score from 0 to 100.',
    },
    fluencyScore: {
      type: Type.INTEGER,
      description: 'Fluency, cadence, and breath control score from 0 to 100.',
    },
    verdict: {
      type: Type.STRING,
      description: 'One of: Excellent, Good Progress, Needs Practice, Unclear Audio',
    },
    encouragement: {
      type: Type.STRING,
      description: 'Warm, encouraging 1-2 sentence praise highlighting what the student did well.',
    },
    spokenFeedbackScript: {
      type: Type.STRING,
      description: 'Natural 45-85 word spoken coaching script with zero markdown formatting.',
    },
    corrections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          word: {
            type: Type.STRING,
            description: 'The specific Arabic word or phrase to refine.',
          },
          category: {
            type: Type.STRING,
            description: 'One of: makharij, tajweed, harakat, missed_word, waqf',
          },
          issue: {
            type: Type.STRING,
            description: 'Brief description of what was heard vs expected.',
          },
          tip: {
            type: Type.STRING,
            description: 'Concrete, actionable articulation or Tajweed instruction.',
          },
        },
        required: ['word', 'category', 'issue', 'tip'],
      },
    },
    nextPracticeDrill: {
      type: Type.STRING,
      description: 'One short actionable practice drill for the next attempt.',
    },
  },
  required: [
    'heardTranscript',
    'overallScore',
    'tajweedScore',
    'makharijScore',
    'fluencyScore',
    'verdict',
    'encouragement',
    'spokenFeedbackScript',
    'corrections',
    'nextPracticeDrill',
  ],
};

// Lightweight sliding-window per-IP rate limiter for AI endpoints
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
const rateBuckets = new Map<string, number[]>();

function scholarRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const existing = rateBuckets.get(key) ?? [];
  const fresh = existing.filter((ts) => now - ts < RATE_WINDOW_MS);

  if (fresh.length >= RATE_MAX_REQUESTS) {
    res.status(429).json({
      error: 'Too many research questions in a short period. Please pause a minute and try again.',
    });
    return;
  }

  fresh.push(now);
  rateBuckets.set(key, fresh);

  // Prevent unbounded map growth under heavy traffic
  if (rateBuckets.size > 1000) {
    for (const [ip, timestamps] of rateBuckets.entries()) {
      if (timestamps.every((ts) => now - ts >= RATE_WINDOW_MS)) {
        rateBuckets.delete(ip);
      }
    }
  }

  next();
}

function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), payment=()');
  next();
}

const DEFAULT_ALLOWED_ORIGINS = [
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
  'http://localhost:3000',
  'tauri://localhost',
  'http://tauri.localhost',
];

const EXTRA_ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const ALLOWED_ORIGINS_SET = new Set<string>([
  ...DEFAULT_ALLOWED_ORIGINS,
  ...EXTRA_ALLOWED_ORIGINS,
]);

function corsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  if (typeof origin === 'string' && ALLOWED_ORIGINS_SET.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, X-Firebase-AppCheck, X-Admin-Preview-Mode',
    );
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}

async function requireVerifiedUser(req: Request, res: Response): Promise<VerifiedFirebaseUser | null> {
  const verified = await verifyFirebaseIdToken(req.headers.authorization);
  if (!verified) {
    res.status(401).json({
      error: 'Please sign in with Google to use AI Study & Recitation features.',
      code: 'AUTH_REQUIRED',
    });
    return null;
  }
  if (!verified.emailVerified) {
    res.status(403).json({
      error: 'Please sign in with a verified Google account to use AI features.',
      code: 'EMAIL_UNVERIFIED',
    });
    return null;
  }
  return verified;
}

interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

const STREAM_IDLE_TIMEOUT_MS = 25_000;

const DEFAULT_PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_FALLBACK_MODEL = 'gemini-4-hydrogen';
const DEPRECATED_GEMINI_MODEL_RE = /^(gemini-1\.5-|gemini-2\.0-|gemini-pro$)/i;
const VALID_GEMINI_MODEL_RE = /^gemini-[a-z0-9.-]+$/i;

interface ScholarAttemptPlan {
  model: string;
  thinkingLevel?: ThinkingLevel;
  firstChunkTimeoutMs: number;
  backoffBeforeMs?: number;
}

const SCHOLAR_ATTEMPT_PLAN: ReadonlyArray<ScholarAttemptPlan> = [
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

function sanitizeGeminiModel(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || DEPRECATED_GEMINI_MODEL_RE.test(trimmed) || !VALID_GEMINI_MODEL_RE.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

function resolveThinkingLevelForModel(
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

function extractErrorStatus(error: unknown): number | undefined {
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

function summarizeUpstreamError(error: unknown, fallback = 'Unknown upstream error'): string {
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

function isRetryableGeminiError(error: unknown): boolean {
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

function sleepWithSignal(ms: number, signal: AbortSignal): Promise<void> {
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

function withTimeout<T>(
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

function buildAttemptPlan(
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

async function openScholarStreamWithFailover(
  ai: GoogleGenAI,
  contents: Content[],
  clientSignal: AbortSignal,
  attemptPlan: ReadonlyArray<ScholarAttemptPlan> = SCHOLAR_ATTEMPT_PLAN,
): Promise<{
  model: string;
  firstText: string;
  iterator: AsyncIterator<{ text?: string }>;
  attemptController: AbortController;
}> {
  let lastError: unknown = new Error('REQUEST_TIMEOUT');

  for (let i = 0; i < attemptPlan.length; i++) {
    const plan = attemptPlan[i];
    if (clientSignal.aborted) {
      throw new Error('CLIENT_ABORTED');
    }
    if (plan.backoffBeforeMs) {
      await sleepWithSignal(plan.backoffBeforeMs, clientSignal);
    }

    const attemptController = new AbortController();
    const onClientAbort = () => attemptController.abort();
    clientSignal.addEventListener('abort', onClientAbort, { once: true });

    try {
      const stream = await withTimeout(
        ai.models.generateContentStream({
          model: plan.model,
          contents,
          config: {
            systemInstruction: SCHOLAR_SYSTEM_INSTRUCTION,
            abortSignal: attemptController.signal,
            ...(plan.thinkingLevel
              ? { thinkingConfig: { thinkingLevel: plan.thinkingLevel } }
              : {}),
          },
        }),
        plan.firstChunkTimeoutMs,
        () => attemptController.abort(),
      );

      const iterator = stream[Symbol.asyncIterator]();
      const startedAt = Date.now();

      // Advance until we receive the first non-empty text token (skipping pure thought chunks)
      while (true) {
        const remainingMs = Math.max(1_500, plan.firstChunkTimeoutMs - (Date.now() - startedAt));
        const next = await withTimeout(iterator.next(), remainingMs, () =>
          attemptController.abort(),
        );
        if (next.done) {
          throw new Error('EMPTY_RESPONSE');
        }
        const chunkText = next.value?.text ?? '';
        if (chunkText.length > 0) {
          clientSignal.removeEventListener('abort', onClientAbort);
          return {
            model: plan.model,
            firstText: chunkText,
            iterator,
            attemptController,
          };
        }
      }
    } catch (err) {
      clientSignal.removeEventListener('abort', onClientAbort);
      attemptController.abort();
      lastError = err;

      if (clientSignal.aborted) {
        throw new Error('CLIENT_ABORTED');
      }

      const hasMoreAttempts = i < attemptPlan.length - 1;
      if (hasMoreAttempts && isRetryableGeminiError(err)) {
        const errSummary = summarizeUpstreamError(err);
        console.warn(
          `[AI Scholar Failover]: ${plan.model} failed (${errSummary.slice(0, 140)}), switching to ${attemptPlan[i + 1].model}`,
        );
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);
  app.use(corsMiddleware);
  app.use((req, res, next) => {
    if (req.path === '/api/ai/recitation') {
      express.json({ limit: '10mb' })(req, res, next);
    } else {
      express.json({ limit: '64kb' })(req, res, next);
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'nimat' });
  });

  app.post('/api/admin/refresh-policy', async (req, res) => {
    const verified = await verifyFirebaseIdToken(req.headers.authorization);
    if (!verified || !verified.isSuperAdmin) {
      res.status(403).json({ error: 'Super Admin verification required.' });
      return;
    }
    invalidateServerConfigCache();
    res.json({ ok: true });
  });

  registerTvPairingRoutes(app);

  async function authorizeAiRoute(
    req: Request,
    res: Response,
    featureKey: 'ai_scholar_qa' | 'ai_recitation_tutor' | 'ai_recitation_voice',
    maintenanceMessage: string,
  ) {
    const verifiedUser = await requireVerifiedUser(req, res);
    if (!verifiedUser) return null;

    const [catalogPolicy, globalConfig, currentUsage] = await Promise.all([
      getServerCatalogPolicy(),
      getServerGlobalConfig(),
      getAuthoritativeDailyUsage(verifiedUser),
    ]);
    const plusStatus = await resolveServerPlusStatus(
      verifiedUser,
      req.header('X-Admin-Preview-Mode'),
      catalogPolicy,
    );

    if (globalConfig.maintenanceMode && !verifiedUser.isSuperAdmin) {
      res.status(503).json({
        error: maintenanceMessage,
        code: 'MAINTENANCE',
      });
      return null;
    }

    const decision = checkFeatureAccessServer(
      featureKey,
      catalogPolicy,
      plusStatus,
      currentUsage,
    );
    if (!decision.allowed) {
      res.status(decision.statusCode).json({
        error: decision.errorMessage,
        code: decision.code,
        featureId: featureKey,
        recommendedPackId: decision.recommendedPackId,
        usedToday: decision.usedToday,
        dailyLimit: decision.dailyLimit,
      });
      return null;
    }

    return { verifiedUser, catalogPolicy, globalConfig, currentUsage, plusStatus };
  }

  function mapGeminiError(
    error: unknown,
    labels: {
      fallback: string;
      timeout: string;
      quota: string;
      unavailable: string;
    },
  ): { statusCode: number; userMessage: string; rawMessage: string } {
    const rawMessage = summarizeUpstreamError(error, labels.fallback);
    const numericStatus = extractErrorStatus(error);
    let statusCode = 500;
    let userMessage = labels.fallback;

    if (rawMessage === 'REQUEST_TIMEOUT') {
      statusCode = 504;
      userMessage = labels.timeout;
    } else if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED')) {
      statusCode = 503;
      userMessage = 'The AI service key needs to be verified in Settings > Secrets.';
    } else if (
      numericStatus === 429 ||
      rawMessage.includes('RESOURCE_EXHAUSTED') ||
      rawMessage.includes('429')
    ) {
      statusCode = 429;
      userMessage = labels.quota;
    } else if (
      numericStatus === 503 ||
      numericStatus === 502 ||
      numericStatus === 504 ||
      numericStatus === 404 ||
      rawMessage.includes('UNAVAILABLE') ||
      rawMessage.includes('NOT_FOUND') ||
      rawMessage.includes('503') ||
      rawMessage.includes('high demand') ||
      rawMessage.includes('overloaded')
    ) {
      statusCode = 503;
      userMessage = labels.unavailable;
    }

    return { statusCode, userMessage, rawMessage };
  }

  app.post('/api/ai/scholar', scholarRateLimiter, async (req, res) => {
    const clientAbortController = new AbortController();
    const handleClientClose = () => {
      if (!res.writableEnded) {
        clientAbortController.abort();
      }
    };
    res.on('close', handleClientClose);

    const wantsStream = Boolean(req.headers.accept?.includes('text/event-stream'));
    let sseStarted = false;

    try {
      const authCtx = await authorizeAiRoute(
        req,
        res,
        'ai_scholar_qa',
        'AI Scholar is temporarily unavailable during scheduled maintenance.',
      );
      if (!authCtx) return;
      const { verifiedUser, catalogPolicy, globalConfig, currentUsage, plusStatus } = authCtx;

      const body = req.body as {
        message?: unknown;
        context?: unknown;
        history?: unknown;
        deepStudyMode?: unknown;
      };

      const requestedDeepStudy = Boolean(body?.deepStudyMode);
      const hasDeepScholarAddon =
        plusStatus.isSuperAdminBypass ||
        plusStatus.activeAddonIds.includes('deep_scholar') ||
        !catalogPolicy.premiumMembershipEnabled;

      if (requestedDeepStudy && !hasDeepScholarAddon) {
        res.status(403).json({
          error: 'Deep Balagah, Arabic Root & Comparative Fiqh Mode requires the Deep Scholar Add-On.',
          code: 'PLUS_REQUIRED',
          featureId: 'ai_scholar_qa',
          recommendedPackId: 'deep_scholar',
        });
        return;
      }

      const rawMessage = typeof body?.message === 'string' ? body.message.trim() : '';
      if (!rawMessage || rawMessage.length > 2000) {
        res.status(400).json({
          error: 'Please enter a question between 1 and 2,000 characters.',
        });
        return;
      }

      const rawContext =
        typeof body?.context === 'string' ? body.context.trim().slice(0, 1200) : '';

      const rawHistory: ChatHistoryTurn[] = Array.isArray(body?.history)
        ? body.history
            .slice(-6)
            .filter(
              (item): item is ChatHistoryTurn =>
                typeof item === 'object' &&
                item !== null &&
                (item.role === 'user' || item.role === 'assistant') &&
                typeof item.content === 'string' &&
                item.content.trim().length > 0,
            )
            .map((item) => ({
              role: item.role,
              content: item.content.trim().slice(0, 1500),
            }))
        : [];

      // Pass structured multi-turn Content[] to prevent prompt-injection role spoofing
      const contents: Content[] = rawHistory.map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.content }],
      }));

      const deepStudyDirective = requestedDeepStudy
        ? '\n\n[Deep Scholar Research Mode Requested: Include a dedicated Arabic Trilateral Root & Morphology breakdown for key terms, rhetorical Balagah subtleties where relevant, and balanced comparative positions across mainstream classical scholarship.]'
        : '';

      const currentUserText = rawContext
        ? `Reference scripture context:\n${rawContext}\n\nQuestion:\n${rawMessage}${deepStudyDirective}`
        : `${rawMessage}${deepStudyDirective}`;

      contents.push({
        role: 'user',
        parts: [{ text: currentUserText }],
      });

      const ai = getGeminiClient();
      // Authoritative model & thinking settings come from Super Admin Firestore config
      const attemptPlan = buildAttemptPlan(
        requestedDeepStudy ? 'gemini-4-hydrogen' : globalConfig.aiScholarPrimaryModel,
        requestedDeepStudy ? 'MEDIUM' : globalConfig.aiScholarThinkingLevel,
        globalConfig.aiScholarFallbackModel,
      );
      const opened = await openScholarStreamWithFailover(
        ai,
        contents,
        clientAbortController.signal,
        attemptPlan,
      );

      const onAbortMidStream = () => opened.attemptController.abort();
      clientAbortController.signal.addEventListener('abort', onAbortMidStream, { once: true });

      try {
        if (wantsStream) {
          sseStarted = true;
          res.status(200);
          res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache, no-transform');
          res.setHeader('Connection', 'keep-alive');
          res.setHeader('X-Accel-Buffering', 'no');
          res.flushHeaders?.();

          res.write(`data: ${JSON.stringify({ delta: opened.firstText })}\n\n`);

          while (!clientAbortController.signal.aborted) {
            const next = await withTimeout(opened.iterator.next(), STREAM_IDLE_TIMEOUT_MS, () =>
              opened.attemptController.abort(),
            );
            if (next.done) break;
            const delta = next.value?.text ?? '';
            if (delta.length > 0) {
              res.write(`data: ${JSON.stringify({ delta })}\n\n`);
            }
          }

          const updatedUsage = await recordAuthoritativeDailyUsage(verifiedUser, currentUsage, {
            scholar: 1,
          });

          if (!res.writableEnded) {
            res.write(
              `data: ${JSON.stringify({ done: true, model: opened.model, usage: updatedUsage })}\n\n`,
            );
            res.end();
          }
          return;
        }

        // Standard JSON response for non-streaming callers
        let fullText = opened.firstText;
        while (!clientAbortController.signal.aborted) {
          const next = await withTimeout(opened.iterator.next(), STREAM_IDLE_TIMEOUT_MS, () =>
            opened.attemptController.abort(),
          );
          if (next.done) break;
          const delta = next.value?.text ?? '';
          if (delta.length > 0) fullText += delta;
        }

        const answer = fullText.trim();
        if (!answer) {
          res.status(502).json({
            error: 'No response was returned by the research assistant. Please try again.',
          });
          return;
        }

        const updatedUsage = await recordAuthoritativeDailyUsage(verifiedUser, currentUsage, {
          scholar: 1,
        });

        res.json({
          answer,
          model: opened.model,
          usage: updatedUsage,
        });
      } finally {
        clientAbortController.signal.removeEventListener('abort', onAbortMidStream);
      }
    } catch (error) {
      if (clientAbortController.signal.aborted) {
        if (!res.writableEnded) res.end();
        return;
      }

      const { statusCode, userMessage, rawMessage } = mapGeminiError(error, {
        fallback: 'Unable to complete your research request right now. Please try again shortly.',
        timeout:
          'The research assistant is taking longer than usual right now. Please tap Retry in a moment.',
        quota: 'AI research quota is temporarily busy. Please wait a moment and try again.',
        unavailable:
          'The AI research service is experiencing temporary high demand. Please retry in a few seconds.',
      });
      console.error('[AI Scholar Error]:', rawMessage);

      if (sseStarted) {
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify({ error: userMessage })}\n\n`);
          res.end();
        }
        return;
      }

      res.status(statusCode).json({ error: userMessage });
    } finally {
      res.off('close', handleClientClose);
    }
  });

  async function synthesizeTeacherVoice(
    scriptText: string,
    voiceName: string,
  ): Promise<{ audioBase64: string; mimeType: string } | null> {
    const cleanScript = scriptText.trim().slice(0, 1200);
    if (!cleanScript) return null;
    const safeVoice = VALID_TTS_VOICES.has(voiceName) ? voiceName : 'Kore';
    const ttsAi = getTtsGeminiClient();
    const ttsResponse = await withTimeout(
      ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanScript,
                speechMetadata: {
                  style: 'Warm, patient, encouraging Quran and Arabic recitation teacher',
                },
              } as Record<string, unknown>,
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoice },
            },
          },
        },
      }),
      22_000,
    );

    const base64Audio =
      ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) return null;
    return { audioBase64: base64Audio, mimeType: 'audio/wav' };
  }

  app.post('/api/ai/recitation', scholarRateLimiter, async (req, res) => {
    try {
      const authCtx = await authorizeAiRoute(
        req,
        res,
        'ai_recitation_tutor',
        'AI Recitation Tutor is temporarily unavailable during scheduled maintenance.',
      );
      if (!authCtx) return;
      const { verifiedUser, catalogPolicy, globalConfig, currentUsage, plusStatus } = authCtx;

      const body = req.body as {
        audioBase64?: unknown;
        mimeType?: unknown;
        targetKind?: unknown;
        referenceLabel?: unknown;
        expectedArabic?: unknown;
        expectedTranslation?: unknown;
        feedbackLanguage?: unknown;
        enableVoiceFeedback?: unknown;
        voiceName?: unknown;
        pace?: unknown;
      };

      const rawAudio = typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      if (!rawAudio || rawAudio.length < 200 || rawAudio.length > 9_500_000) {
        res.status(400).json({
          error: 'Please record a clear audio clip (between 1 and 60 seconds) and try again.',
        });
        return;
      }

      const rawMime =
        typeof body?.mimeType === 'string'
          ? body.mimeType.split(';')[0].trim().toLowerCase()
          : 'audio/webm';
      const safeMime = VALID_AUDIO_MIME_TYPES.has(rawMime) ? rawMime : 'audio/webm';
      const targetKind = body?.targetKind === 'hadith' ? 'hadith' : 'quran';
      const referenceLabel =
        typeof body?.referenceLabel === 'string'
          ? body.referenceLabel.trim().slice(0, 140)
          : 'Selected Passage';
      const expectedArabic =
        typeof body?.expectedArabic === 'string' ? body.expectedArabic.trim().slice(0, 2500) : '';
      if (!expectedArabic) {
        res
          .status(400)
          .json({ error: 'Expected Arabic passage is required for recitation coaching.' });
        return;
      }

      const expectedTranslation =
        typeof body?.expectedTranslation === 'string'
          ? body.expectedTranslation.trim().slice(0, 1200)
          : '';

      const requestedLang =
        typeof body?.feedbackLanguage === 'string' ? body.feedbackLanguage : 'english';
      let effectiveLang =
        requestedLang === 'arabic' || requestedLang === 'bilingual' ? requestedLang : 'english';

      if (effectiveLang !== 'english') {
        const bilingualDecision = checkFeatureAccessServer(
          'ai_recitation_bilingual',
          catalogPolicy,
          plusStatus,
          currentUsage,
        );
        if (!bilingualDecision.allowed) {
          res.status(bilingualDecision.statusCode).json({
            error: bilingualDecision.errorMessage,
            code: bilingualDecision.code,
            featureId: 'ai_recitation_bilingual',
            recommendedPackId: bilingualDecision.recommendedPackId,
          });
          return;
        }
      }

      const pace =
        body?.pace === 'tahqiq' || body?.pace === 'hadr' ? body.pace : 'tadwir';
      const paceDirective =
        pace === 'tahqiq'
          ? 'Student Pace Setting: Tahqiq (deliberate, slow learning pace). Expect careful articulation and full Madd counts (4–6 harakat on Madd Muttasil/Munfasil).'
          : pace === 'hadr'
            ? 'Student Pace Setting: Hadr (brisk, fluent revision pace). Do NOT falsely penalize natural brisk tempo or permitted shortened Munfasil (2 harakat) if Makharij, Ghunnah, and 2-harakat Madd Tabi‘i remain accurate.'
            : 'Student Pace Setting: Tadwir (balanced moderate recitation pace). Expect clear 2-harakat natural Madd and moderate 4-harakat secondary Madd.';

      const languageDirective =
        effectiveLang === 'arabic'
          ? 'Write all feedback fields (encouragement, spokenFeedbackScript, issue, tip, nextPracticeDrill) in clear, gentle Modern Standard Arabic.'
          : effectiveLang === 'bilingual'
            ? 'Write encouragement and spokenFeedbackScript starting with a warm Arabic greeting and brief Arabic guidance followed by clear English coaching. Keep corrections in English with Arabic words quoted.'
            : 'Write all feedback in clear, warm English while quoting exact Arabic words and authentic Tajweed terms (e.g., Ghunnah, Madd, Qalqalah, Makhraj).';

      const promptText = `Passage Type: ${targetKind === 'quran' ? 'Holy Quran (evaluate Tajweed, Makharij, Harakat, and Fluency)' : 'Authentic Prophetic Hadith in Arabic (evaluate Classical Arabic pronunciation, Makharij, Harakat/I‘rab, and Fluency)'}
Reference: ${referenceLabel}
Expected Arabic Text:
${expectedArabic}
${expectedTranslation ? `\nMeaning (for context):\n${expectedTranslation}` : ''}

${paceDirective}
Language Preference: ${languageDirective}

Listen carefully to the attached student audio recording and return the structured JSON teacher evaluation.`;

      const ai = getGeminiClient();
      const primaryModel = sanitizeGeminiModel(
        globalConfig.aiRecitationModel,
        'gemini-3.5-flash-lite',
      );
      const secondaryModel =
        primaryModel === 'gemini-3.5-flash-lite' ? 'gemini-4-hydrogen' : 'gemini-3.5-flash-lite';

      const recitationAttempts: ReadonlyArray<{
        model: string;
        backoffMs: number;
      }> = [
        { model: primaryModel, backoffMs: 0 },
        { model: primaryModel, backoffMs: 900 },
        { model: secondaryModel, backoffMs: 1_200 },
      ];

      let rawJsonText = '';
      let usedModel = primaryModel;
      let lastErr: unknown = null;

      for (const attempt of recitationAttempts) {
        if (attempt.backoffMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, attempt.backoffMs));
        }
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model: attempt.model,
              contents: {
                parts: [
                  {
                    inlineData: {
                      mimeType: safeMime,
                      data: rawAudio,
                    },
                  },
                  { text: promptText },
                ],
              },
              config: {
                systemInstruction: RECITATION_SYSTEM_INSTRUCTION,
                responseMimeType: 'application/json',
                responseSchema: RECITATION_RESPONSE_SCHEMA,
              },
            }),
            35_000,
          );
          const candidateText = (response.text ?? '').trim();
          if (candidateText) {
            rawJsonText = candidateText;
            usedModel = attempt.model;
            break;
          }
        } catch (err) {
          lastErr = err;
          if (!isRetryableGeminiError(err)) {
            throw err;
          }
        }
      }

      if (!rawJsonText) {
        throw lastErr instanceof Error ? lastErr : new Error('EMPTY_RESPONSE');
      }

      const cleanedJson = rawJsonText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const feedback = JSON.parse(cleanedJson) as {
        heardTranscript: string;
        overallScore: number;
        tajweedScore: number;
        makharijScore: number;
        fluencyScore: number;
        verdict: string;
        encouragement: string;
        spokenFeedbackScript: string;
        corrections: Array<{
          word: string;
          category: string;
          issue: string;
          tip: string;
        }>;
        nextPracticeDrill: string;
      };

      const requestedVoice = body?.enableVoiceFeedback === true;
      const requestedVoiceName = typeof body?.voiceName === 'string' ? body.voiceName : 'Kore';

      const voiceDecision = checkFeatureAccessServer(
        'ai_recitation_voice',
        catalogPolicy,
        plusStatus,
        currentUsage,
      );
      const personaDecision = checkFeatureAccessServer(
        'ai_recitation_personas',
        catalogPolicy,
        plusStatus,
        currentUsage,
      );

      const safeVoiceName =
        personaDecision.allowed && VALID_TTS_VOICES.has(requestedVoiceName)
          ? requestedVoiceName
          : 'Kore';

      let voiceAudioBase64: string | null = null;
      let voiceMimeType: string | null = null;
      let voiceError: string | null = null;
      let voiceSynthesized = false;

      if (requestedVoice && feedback.spokenFeedbackScript) {
        if (!voiceDecision.allowed) {
          voiceError = voiceDecision.errorMessage;
        } else {
          try {
            const synth = await synthesizeTeacherVoice(
              feedback.spokenFeedbackScript,
              safeVoiceName,
            );
            if (synth) {
              voiceAudioBase64 = synth.audioBase64;
              voiceMimeType = synth.mimeType;
              voiceSynthesized = true;
            }
          } catch (ttsErr) {
            console.warn('[Recitation TTS Warning]:', summarizeUpstreamError(ttsErr));
            voiceError = 'Voice synthesis is temporarily busy; written captions are shown below.';
          }
        }
      }

      const updatedUsage = await recordAuthoritativeDailyUsage(verifiedUser, currentUsage, {
        recitation: 1,
        voice: voiceSynthesized ? 1 : 0,
      });

      res.json({
        feedback,
        model: usedModel,
        voiceAudioBase64,
        voiceMimeType,
        voiceError,
        usage: updatedUsage,
      });
    } catch (error) {
      const { statusCode, userMessage, rawMessage } = mapGeminiError(error, {
        fallback: 'Unable to analyze your recitation right now. Please try again shortly.',
        timeout: 'Recitation analysis timed out. Please try a shorter clip or retry.',
        quota: 'AI coaching is temporarily busy. Please pause a moment and try again.',
        unavailable:
          'The AI recitation teacher is experiencing brief high demand. Please tap Recite Again in a few seconds.',
      });
      console.error('[Recitation Tutor Error]:', rawMessage);
      res.status(statusCode).json({ error: userMessage });
    }
  });

  app.post('/api/ai/recitation-tts', scholarRateLimiter, async (req, res) => {
    try {
      const authCtx = await authorizeAiRoute(
        req,
        res,
        'ai_recitation_voice',
        'Teacher voice synthesis is temporarily unavailable during maintenance.',
      );
      if (!authCtx) return;
      const { verifiedUser, catalogPolicy, currentUsage, plusStatus } = authCtx;

      const body = req.body as { text?: unknown; voiceName?: unknown };
      const text = typeof body?.text === 'string' ? body.text.trim() : '';
      const voiceName = typeof body?.voiceName === 'string' ? body.voiceName.trim() : 'Kore';
      if (!text || text.length > 1200) {
        res.status(400).json({ error: 'Text must be between 1 and 1,200 characters.' });
        return;
      }
      if (!VALID_TTS_VOICES.has(voiceName)) {
        res.status(400).json({ error: 'Unsupported teacher voice selected.' });
        return;
      }

      if (voiceName !== 'Kore') {
        const personaDecision = checkFeatureAccessServer(
          'ai_recitation_personas',
          catalogPolicy,
          plusStatus,
          currentUsage,
        );
        if (!personaDecision.allowed) {
          res.status(personaDecision.statusCode).json({
            error: personaDecision.errorMessage,
            code: personaDecision.code,
            featureId: 'ai_recitation_personas',
            recommendedPackId: personaDecision.recommendedPackId,
          });
          return;
        }
      }

      const synth = await synthesizeTeacherVoice(text, voiceName);
      if (!synth) {
        res.status(502).json({ error: 'Unable to synthesize teacher voice.' });
        return;
      }

      const updatedUsage = await recordAuthoritativeDailyUsage(verifiedUser, currentUsage, {
        voice: 1,
      });

      res.json({
        voiceAudioBase64: synth.audioBase64,
        voiceMimeType: synth.mimeType,
        usage: updatedUsage,
      });
    } catch (error) {
      console.error('[Recitation TTS Route Error]:', summarizeUpstreamError(error));
      res.status(503).json({ error: 'Teacher voice synthesis is temporarily unavailable.' });
    }
  });

  // Return clean JSON 404 for unknown API routes instead of SPA HTML
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Clean JSON error handling for malformed JSON bodies or unexpected server errors
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    const isJsonSyntaxError =
      (err instanceof SyntaxError && 'body' in err) ||
      (typeof err === 'object' &&
        err !== null &&
        'type' in err &&
        (err as { type?: unknown }).type === 'entity.parse.failed');

    if (isJsonSyntaxError) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }

    if (req.path.startsWith('/api/')) {
      console.error('[API Error Middleware]:', err instanceof Error ? err.message : String(err));
      if (!res.headersSent) {
        res.status(500).json({ error: 'An unexpected server error occurred.' });
      }
      return;
    }

    next(err);
  });

  if (!isProd) {
    app.use((req, res, next) => {
      if (req.path === '/' || req.path.endsWith('.html') || req.path.startsWith('/src/')) {
        res.setHeader('Cache-Control', 'no-store');
      }
      next();
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const NO_CACHE_FILES = new Set([
      'index.html',
      'sw.js',
      'registerSW.js',
      'manifest.webmanifest',
      'firebase-messaging-sw.js',
    ]);
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          const rel = path.relative(distPath, filePath).replace(/\\/g, '/');
          if (NO_CACHE_FILES.has(base)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (rel.startsWith('assets/') && /\-[A-Za-z0-9_-]{6,}\./.test(base)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const mode = ACTIVE_FIREBASE_SERVER_CONFIG.isOverride ? 'env override' : 'default';
    console.log(
      `Nimat - Live with Islam server running on http://0.0.0.0:${PORT} [Firebase ${ACTIVE_FIREBASE_SERVER_CONFIG.environment}: ${ACTIVE_FIREBASE_SERVER_CONFIG.projectId} / ${ACTIVE_FIREBASE_SERVER_CONFIG.databaseId} (${mode})]`,
    );
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
