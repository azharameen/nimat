import type { Express } from 'express';
import type { Content, GoogleGenAI, Part } from '@google/genai';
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
import { recordAuthoritativeDailyUsage, reserveInFlightUsage } from '../entitlementGuard.ts';
import { scholarRateLimiter } from '../middleware/security.ts';
import { serverLogger } from '../logger.ts';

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

interface RawAttachmentInput {
  type?: unknown;
  name?: unknown;
  mimeType?: unknown;
  data?: unknown;
  textContent?: unknown;
  scriptureData?: {
    surahNumber?: unknown;
    surahName?: unknown;
    ayahNumber?: unknown;
    text?: unknown;
  };
}

interface RawContextSettingsInput {
  madhhab?: unknown;
  depth?: unknown;
}

function parseAndBuildMultimodalParts(
  rawMessage: string,
  rawContext: string,
  attachmentsInput: unknown,
  contextSettingsInput: unknown,
  requestedDeepStudy: boolean,
): { userParts: Part[]; hasImage: boolean } {
  const parts: Part[] = [];
  let supplementalText = '';

  // 1. Process attachments (multimodal images, text docs, scripture passages)
  const attachments = Array.isArray(attachmentsInput) ? attachmentsInput : [];
  let imageCount = 0;

  for (const rawAtt of attachments) {
    if (typeof rawAtt !== 'object' || rawAtt === null) continue;
    const att = rawAtt as RawAttachmentInput;
    const type = typeof att.type === 'string' ? att.type : '';

    if (type === 'image' && typeof att.data === 'string' && imageCount < 3) {
      const rawData = att.data.trim();
      const match = rawData.match(/^data:([^;]+);base64,(.+)$/);
      const mimeType = match
        ? match[1]
        : typeof att.mimeType === 'string'
          ? att.mimeType
          : 'image/jpeg';
      const base64Data = match ? match[2] : rawData;

      if (
        /^image\/(jpeg|jpg|png|webp|gif)$/i.test(mimeType) &&
        base64Data.length > 0 &&
        base64Data.length < 8_000_000 &&
        /^[A-Za-z0-9+/=\r\n]+$/.test(base64Data)
      ) {
        parts.push({
          inlineData: {
            mimeType:
              mimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : mimeType.toLowerCase(),
            data: base64Data.replace(/[\r\n]+/g, ''),
          },
        });
        imageCount++;
      }
    } else if (type === 'document') {
      const docName = typeof att.name === 'string' ? att.name.slice(0, 100) : 'Document';
      const docText = typeof att.textContent === 'string' ? att.textContent.slice(0, 4000) : '';
      if (docText.trim().length > 0) {
        supplementalText += `\n\n[Attached Reference Document "${docName}"]:\n"""\n${docText.trim()}\n"""`;
      }
    } else if (type === 'scripture' && att.scriptureData) {
      const s = att.scriptureData;
      const surahName = typeof s.surahName === 'string' ? s.surahName : '';
      const surahNum = typeof s.surahNumber === 'number' ? s.surahNumber : '';
      const ayahNum = typeof s.ayahNumber === 'number' ? s.ayahNumber : '';
      const vText = typeof s.text === 'string' ? s.text.slice(0, 2000) : '';
      if (vText.trim().length > 0) {
        supplementalText += `\n\n[Attached Scripture Passage: Surah ${surahName} (${surahNum}:${ayahNum})]:\n"""\n${vText.trim()}\n"""`;
      }
    }
  }

  // 2. Process Context Settings (Madhhab, Depth)
  let contextDirective = '';
  if (typeof contextSettingsInput === 'object' && contextSettingsInput !== null) {
    const cs = contextSettingsInput as RawContextSettingsInput;
    const madhhab = typeof cs.madhhab === 'string' ? cs.madhhab.toLowerCase() : '';
    if (madhhab === 'hanafi') {
      contextDirective +=
        "\n\n[Jurisprudential School (Madhhab) Directive: Please present rulings and opinions primarily in accordance with the classical Hanafi school (citing foundational references such as Imam Abu Hanifah, Abu Yusuf, al-Shaybani, al-Quduri, or al-Marghinani's al-Hidayah), noting the wider Sunni scholarly consensus respectfully.]";
    } else if (madhhab === 'maliki') {
      contextDirective +=
        "\n\n[Jurisprudential School (Madhhab) Directive: Please present rulings and opinions primarily in accordance with the classical Maliki school (citing foundational references such as Imam Malik's Muwatta, al-Mudawwanah, or Mukhtasar Khalil), noting the practice of the people of Madinah ('Amal Ahl al-Madinah).]";
    } else if (madhhab === 'shafii') {
      contextDirective +=
        "\n\n[Jurisprudential School (Madhhab) Directive: Please present rulings and opinions primarily in accordance with the classical Shafi'i school (citing foundational references such as Imam al-Shafi'i's Kitab al-Umm or Imam an-Nawawi's Minhaj at-Talibin and al-Majmu').]";
    } else if (madhhab === 'hanbali') {
      contextDirective +=
        "\n\n[Jurisprudential School (Madhhab) Directive: Please present rulings and opinions primarily in accordance with the classical Hanbali school (citing foundational references such as Imam Ahmad ibn Hanbal, Ibn Qudamah's al-Mughni, or Zad al-Mustaqni').]";
    }

    const depth = typeof cs.depth === 'string' ? cs.depth.toLowerCase() : '';
    if (depth === 'concise') {
      contextDirective +=
        '\n\n[Response Depth Directive: Please provide a direct, concise, high-impact answer strictly under 180 words while preserving exact Surah:Ayah and Hadith citations.]';
    }
  }

  const deepStudyDirective = requestedDeepStudy
    ? '\n\n[Deep Scholar Research Mode Requested: Include a dedicated Arabic Trilateral Root & Morphology breakdown for key terms, rhetorical Balagah subtleties where relevant, and balanced comparative positions across mainstream classical scholarship.]'
    : '';

  const combinedUserText = `${rawContext ? `Reference scripture context:\n${rawContext}\n\n` : ''}${
    supplementalText ? `${supplementalText.trim()}\n\n` : ''
  }Question:\n${rawMessage}${contextDirective}${deepStudyDirective}`.trim();

  parts.push({ text: combinedUserText });

  return { userParts: parts, hasImage: imageCount > 0 };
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

    let releaseScholarReservation: (() => void) | null = null;
    try {
      const authCtx = await authorizeAiRoute(
        req,
        res,
        'ai_scholar_qa',
        'AI Scholar is temporarily unavailable during scheduled maintenance.',
      );
      if (!authCtx) return;
      const { verifiedUser, catalogPolicy, globalConfig, currentUsage, plusStatus } = authCtx;
      releaseScholarReservation = reserveInFlightUsage(verifiedUser.uid, currentUsage.dateKey, {
        scholar: 1,
      });

      const body = req.body as {
        message?: unknown;
        context?: unknown;
        history?: unknown;
        deepStudyMode?: unknown;
        attachments?: unknown;
        contextSettings?: unknown;
      };

      const requestedDeepStudy =
        Boolean(body?.deepStudyMode) ||
        (typeof body?.contextSettings === 'object' &&
          body?.contextSettings !== null &&
          (body.contextSettings as RawContextSettingsInput).depth === 'deep');
      const hasDeepScholarAddon =
        plusStatus.isSuperAdminBypass ||
        plusStatus.activeAddonIds.includes('deep_scholar') ||
        !catalogPolicy.premiumMembershipEnabled;

      if (requestedDeepStudy && !hasDeepScholarAddon) {
        res.status(403).json({
          error:
            'Deep Balagah, Arabic Root & Comparative Fiqh Mode requires the Deep Scholar Add-On.',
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

      const { userParts } = parseAndBuildMultimodalParts(
        rawMessage,
        rawContext,
        body?.attachments,
        body?.contextSettings,
        requestedDeepStudy,
      );

      contents.push({
        role: 'user',
        parts: userParts,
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

      // Record usage once the first real text chunk is generated so mid-stream aborts cannot bypass quotas.
      const updatedUsagePromise = recordAuthoritativeDailyUsage(verifiedUser, currentUsage, {
        scholar: 1,
      });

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

          const updatedUsage = await updatedUsagePromise;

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

        const updatedUsage = await updatedUsagePromise;
        const answer = fullText.trim();
        if (!answer) {
          res.status(502).json({
            error: 'No response was returned by the research assistant. Please try again.',
          });
          return;
        }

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
      serverLogger.error('ai_scholar', rawMessage, {
        method: req.method,
        route: req.path,
        statusCode,
      });

      if (sseStarted) {
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify({ error: userMessage })}\n\n`);
          res.end();
        }
        return;
      }

      res.status(statusCode).json({ error: userMessage });
    } finally {
      releaseScholarReservation?.();
      res.off('close', handleClientClose);
    }
  });
}
