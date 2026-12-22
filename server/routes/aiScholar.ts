import type { Express } from 'express';
import type { Content, GoogleGenAI } from '@google/genai';
import {
  buildAttemptPlan,
  isRetryableGeminiError,
  SCHOLAR_ATTEMPT_PLAN,
  sleepWithSignal,
  summarizeUpstreamError,
  withTimeout,
  type ScholarAttemptPlan,
} from '../ai/geminiHelpers.ts';
import { authorizeAiRoute, getGeminiClient, mapGeminiError } from '../ai/clientsAndAuth.ts';
import { recordAuthoritativeDailyUsage } from '../entitlementGuard.ts';
import { scholarRateLimiter } from '../middleware/security.ts';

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

interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

const STREAM_IDLE_TIMEOUT_MS = 25_000;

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

export function registerAiScholarRoutes(app: Express): void {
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
}
