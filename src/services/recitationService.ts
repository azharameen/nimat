import { buildAuthorizedAiHeaders } from './entitlementService';
import { getOptionalAppCheckToken } from './firebaseTelemetry';
import { getApiUrl } from '../utils/apiUrl';
import type {
  AiDailyUsageRecord,
  RecitationFeedbackLanguage,
  RecitationFeedbackResult,
  RecitationHistoryEntry,
  RecitationPace,
  RecitationTargetKind,
  RecitationVoiceName,
} from '../types/app';

export type AiApiErrorCode =
  | 'AUTH_REQUIRED'
  | 'EMAIL_UNVERIFIED'
  | 'PLUS_REQUIRED'
  | 'QUOTA_REACHED'
  | 'FEATURE_DISABLED'
  | 'MAINTENANCE'
  | 'UNKNOWN';

export class AiApiError extends Error {
  readonly status: number;
  readonly code: AiApiErrorCode;
  readonly featureId?: string;
  readonly recommendedPackId?: string;

  constructor(
    message: string,
    status: number,
    code: AiApiErrorCode = 'UNKNOWN',
    featureId?: string,
    recommendedPackId?: string,
  ) {
    super(message);
    this.name = 'AiApiError';
    this.status = status;
    this.code = code;
    this.featureId = featureId;
    this.recommendedPackId = recommendedPackId;
  }
}

const RECITATION_HISTORY_KEY = 'noor_al_huda_recitation_history_v1';
const MAX_HISTORY_ITEMS = 25;
export const MAX_RECORDING_SECONDS = 60;

export const RECITATION_VOICE_OPTIONS: ReadonlyArray<{
  id: RecitationVoiceName;
  label: string;
  descriptor: string;
}> = [
  { id: 'Kore', label: 'Kore', descriptor: 'Warm & clear' },
  { id: 'Charon', label: 'Charon', descriptor: 'Calm & deep' },
  { id: 'Zephyr', label: 'Zephyr', descriptor: 'Gentle & crisp' },
  { id: 'Puck', label: 'Puck', descriptor: 'Encouraging & steady' },
  { id: 'Fenrir', label: 'Fenrir', descriptor: 'Measured & scholarly' },
];

export const RECITATION_LANGUAGE_OPTIONS: ReadonlyArray<{
  id: RecitationFeedbackLanguage;
  label: string;
}> = [
  { id: 'english', label: 'English + Tajweed terms' },
  { id: 'bilingual', label: 'Arabic & English' },
  { id: 'arabic', label: 'العربية (Arabic)' },
];

export const RECITATION_PACE_OPTIONS: ReadonlyArray<{
  id: RecitationPace;
  label: string;
  arabicLabel: string;
  hint: string;
}> = [
  { id: 'tahqiq', label: 'Tahqiq', arabicLabel: 'تحقيق', hint: 'Slow · Full Madd' },
  { id: 'tadwir', label: 'Tadwir', arabicLabel: 'تدوير', hint: 'Balanced Pace' },
  { id: 'hadr', label: 'Hadr', arabicLabel: 'حدر', hint: 'Brisk Revision' },
];

export interface RecitationAnalysisRequest {
  audioBase64: string;
  mimeType: string;
  targetKind: RecitationTargetKind;
  referenceLabel: string;
  expectedArabic: string;
  expectedTranslation?: string;
  feedbackLanguage: RecitationFeedbackLanguage;
  pace?: RecitationPace;
  enableVoiceFeedback: boolean;
  voiceName: RecitationVoiceName;
  preferredModel?: string;
}

export interface RecitationAnalysisResponse {
  feedback: RecitationFeedbackResult;
  model: string;
  voiceAudioBase64: string | null;
  voiceMimeType: string | null;
  voiceError: string | null;
  usage?: AiDailyUsageRecord;
}

export function isMicrophoneSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

export function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'audio/webm';
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Failed to encode audio clip.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Unable to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0?: { transcript?: string };
  }>;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

export function startLiveArabicCaptions(
  onTranscript: (text: string) => void,
): { stop: () => void } | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) return null;

  try {
    const recognition = new Ctor();
    recognition.lang = 'ar-SA';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        const transcript = event.results[i]?.[0]?.transcript?.trim();
        if (transcript) parts.push(transcript);
      }
      if (parts.length > 0) {
        onTranscript(parts.join(' '));
      }
    };
    recognition.onerror = () => {
      // Live browser captions are optional enhancement; ignore silent recognition failures
    };
    recognition.start();

    return {
      stop: () => {
        try {
          recognition.stop();
        } catch {
          try {
            recognition.abort();
          } catch {
            // Ignore cleanup errors
          }
        }
      },
    };
  } catch {
    return null;
  }
}

interface AiErrorPayload {
  error?: string;
  code?: AiApiErrorCode;
  featureId?: string;
  recommendedPackId?: string;
}

async function postAiJson<TResponse>(
  url: string,
  body: Record<string, unknown>,
  signal: AbortSignal | undefined,
  fallbackError: string,
  isValidPayload: (data: Partial<TResponse>) => boolean,
): Promise<Partial<TResponse>> {
  const appCheckToken = await getOptionalAppCheckToken();
  const headers = await buildAuthorizedAiHeaders({
    'Content-Type': 'application/json',
    ...(appCheckToken ? { 'X-Firebase-AppCheck': appCheckToken } : {}),
  });

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  });

  const data = (await response.json().catch(() => ({}))) as Partial<TResponse> & AiErrorPayload;
  if (!response.ok || !isValidPayload(data)) {
    throw new AiApiError(
      data.error || fallbackError,
      response.status,
      data.code || 'UNKNOWN',
      data.featureId,
      data.recommendedPackId,
    );
  }
  return data;
}

export async function analyzeRecitationAudio(
  request: RecitationAnalysisRequest,
  signal?: AbortSignal,
): Promise<RecitationAnalysisResponse> {
  const data = await postAiJson<RecitationAnalysisResponse>(
    getApiUrl('/api/ai/recitation'),
    request as unknown as Record<string, unknown>,
    signal,
    'Unable to analyze your recitation right now. Please try again.',
    (payload) => Boolean(payload.feedback),
  );

  return {
    feedback: data.feedback!,
    model: data.model || 'gemini-3.5-flash-lite',
    voiceAudioBase64: data.voiceAudioBase64 ?? null,
    voiceMimeType: data.voiceMimeType ?? null,
    voiceError: data.voiceError ?? null,
    usage: data.usage,
  };
}

export async function synthesizeRecitationVoice(
  text: string,
  voiceName: RecitationVoiceName,
  signal?: AbortSignal,
): Promise<{ voiceAudioBase64: string; voiceMimeType: string; usage?: AiDailyUsageRecord }> {
  const data = await postAiJson<{
    voiceAudioBase64: string;
    voiceMimeType: string;
    usage?: AiDailyUsageRecord;
  }>(
    getApiUrl('/api/ai/recitation-tts'),
    { text, voiceName },
    signal,
    'Teacher voice is temporarily unavailable.',
    (payload) => Boolean(payload.voiceAudioBase64),
  );

  return {
    voiceAudioBase64: data.voiceAudioBase64!,
    voiceMimeType: data.voiceMimeType || 'audio/wav',
    usage: data.usage,
  };
}

export function loadRecitationHistory(): RecitationHistoryEntry[] {
  try {
    const raw = localStorage.getItem(RECITATION_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_HISTORY_ITEMS) as RecitationHistoryEntry[];
  } catch {
    return [];
  }
}

export function appendRecitationHistory(
  entry: Omit<RecitationHistoryEntry, 'id' | 'createdAt'>,
): RecitationHistoryEntry[] {
  const created: RecitationHistoryEntry = {
    ...entry,
    id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
  };
  const existing = loadRecitationHistory();
  const next = [created, ...existing].slice(0, MAX_HISTORY_ITEMS);
  try {
    localStorage.setItem(RECITATION_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage restrictions
  }
  return next;
}

export function clearRecitationHistory(): void {
  try {
    localStorage.removeItem(RECITATION_HISTORY_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
