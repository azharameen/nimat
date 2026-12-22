import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { extractErrorStatus, summarizeUpstreamError } from './geminiHelpers.ts';
import {
  checkFeatureAccessServer,
  getAuthoritativeDailyUsage,
  getServerCatalogPolicy,
  getServerGlobalConfig,
  resolveServerPlusStatus,
  verifyFirebaseIdToken,
  type VerifiedFirebaseUser,
} from '../entitlementGuard.ts';

export const VALID_TTS_VOICES = new Set(['Kore', 'Charon', 'Zephyr', 'Puck', 'Fenrir']);
export const VALID_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
  'audio/aac',
  'audio/x-m4a',
]);

export function getGeminiClient(): GoogleGenAI {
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
export function getTtsGeminiClient(): GoogleGenAI {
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

export async function requireVerifiedUser(
  req: Request,
  res: Response,
): Promise<VerifiedFirebaseUser | null> {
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

export async function authorizeAiRoute(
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

export function mapGeminiError(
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
