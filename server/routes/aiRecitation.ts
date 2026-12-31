import type { Express } from 'express';
import { Type } from '@google/genai';
import {
  isRetryableGeminiError,
  sanitizeGeminiModel,
  summarizeUpstreamError,
  withTimeout,
} from '../ai/geminiHelpers.ts';
import {
  authorizeAiRoute,
  getGeminiClient,
  getTtsGeminiClient,
  mapGeminiError,
  VALID_AUDIO_MIME_TYPES,
  VALID_TTS_VOICES,
} from '../ai/clientsAndAuth.ts';
import {
  checkFeatureAccessServer,
  recordAuthoritativeDailyUsage,
  reserveInFlightUsage,
} from '../entitlementGuard.ts';
import { scholarRateLimiter } from '../middleware/security.ts';
import { serverLogger } from '../logger.ts';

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

const VALID_VERDICTS = new Set(['Excellent', 'Good Progress', 'Needs Practice', 'Unclear Audio']);
const VALID_CORRECTION_CATEGORIES = new Set([
  'makharij',
  'tajweed',
  'harakat',
  'missed_word',
  'waqf',
]);

function clampScore(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function clampText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen);
}

export function sanitizeRecitationFeedback(raw: unknown) {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawVerdict = clampText(obj.verdict, 40, 'Needs Practice');
  const verdict = VALID_VERDICTS.has(rawVerdict) ? rawVerdict : 'Needs Practice';
  const rawCorrections = Array.isArray(obj.corrections) ? obj.corrections : [];
  const corrections = rawCorrections
    .slice(0, 15)
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => {
      const cat = clampText(item.category, 24, 'tajweed').toLowerCase();
      return {
        word: clampText(item.word, 120),
        category: VALID_CORRECTION_CATEGORIES.has(cat) ? cat : 'tajweed',
        issue: clampText(item.issue, 300),
        tip: clampText(item.tip, 300),
      };
    })
    .filter((c) => c.word.length > 0 || c.issue.length > 0);

  return {
    heardTranscript: clampText(obj.heardTranscript, 2500),
    overallScore: clampScore(obj.overallScore),
    tajweedScore: clampScore(obj.tajweedScore),
    makharijScore: clampScore(obj.makharijScore),
    fluencyScore: clampScore(obj.fluencyScore),
    verdict,
    encouragement: clampText(obj.encouragement, 600),
    spokenFeedbackScript: clampText(obj.spokenFeedbackScript, 1200),
    corrections,
    nextPracticeDrill: clampText(obj.nextPracticeDrill, 400),
  };
}

export function registerAiRecitationRoutes(app: Express): void {
  app.post('/api/ai/recitation', scholarRateLimiter, async (req, res) => {
    let releaseRecReservation: (() => void) | null = null;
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

      const rawAudioInput = typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const rawAudio = rawAudioInput.replace(/[\r\n]+/g, '');
      if (
        !rawAudio ||
        rawAudio.length < 200 ||
        rawAudio.length > 9_500_000 ||
        !/^[A-Za-z0-9+/]+=*$/.test(rawAudio)
      ) {
        res.status(400).json({
          error: 'Please record a clear audio clip (between 1 and 60 seconds) and try again.',
        });
        return;
      }

      const rawMime =
        typeof body?.mimeType === 'string'
          ? body.mimeType.split(';')[0].trim().toLowerCase()
          : 'audio/webm';
      if (!VALID_AUDIO_MIME_TYPES.has(rawMime)) {
        res.status(400).json({
          error: 'Unsupported audio recording format. Please try recording again.',
        });
        return;
      }
      const safeMime = rawMime;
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
      const effectiveLang =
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

      releaseRecReservation = reserveInFlightUsage(verifiedUser.uid, currentUsage.dateKey, {
        recitation: 1,
      });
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

      const feedback = sanitizeRecitationFeedback(JSON.parse(cleanedJson));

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
          const releaseVoiceReservation = reserveInFlightUsage(
            verifiedUser.uid,
            currentUsage.dateKey,
            { voice: 1 },
          );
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
          } finally {
            releaseVoiceReservation();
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
      serverLogger.error('ai_recitation', rawMessage, {
        method: req.method,
        route: req.path,
        statusCode,
      });
      res.status(statusCode).json({ error: userMessage });
    } finally {
      releaseRecReservation?.();
    }
  });

  app.post('/api/ai/recitation-tts', scholarRateLimiter, async (req, res) => {
    let releaseVoiceReservation: (() => void) | null = null;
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

      releaseVoiceReservation = reserveInFlightUsage(verifiedUser.uid, currentUsage.dateKey, {
        voice: 1,
      });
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
      serverLogger.error('ai_recitation_tts', summarizeUpstreamError(error), {
        method: req.method,
        route: req.path,
        statusCode: 503,
      });
      res.status(503).json({ error: 'Teacher voice synthesis is temporarily unavailable.' });
    } finally {
      releaseVoiceReservation?.();
    }
  });
}
