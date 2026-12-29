import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Sparkle } from '@phosphor-icons/react';
import { useApp } from '../context/AppContext';
import { useRemoteConfig } from '../context/RemoteConfigContext';
import { useBackOnEscape } from '../hooks/useDialogA11y';
import { useEntitlements } from '../hooks/useEntitlements';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { buildAuthorizedAiHeaders } from '../services/entitlementService';
import {
  getOptionalAppCheckToken,
  logAppEvent,
  traceAsync,
} from '../services/firebaseTelemetry';
import { getApiUrl } from '../utils/apiUrl';
import type { AiDailyUsageRecord, ScholarMessage } from '../types/app';
import type { ScholarAttachment, ScholarContextSettings } from '../types/navigation';
import { Button, EmptyState, SurfaceCard } from './ui';
import { SignInBenefitsCard } from './recitation/SignInBenefitsCard';
import {
  ScholarComposer,
  ScholarHeader,
  ScholarMessageList,
  useTextToSpeech,
} from './scholar';

export interface AIScholarViewProps {
  backLabel?: string;
  onBack?: () => void;
}

export const AIScholarView: React.FC<AIScholarViewProps> = ({
  backLabel = 'Home',
  onBack,
}) => {
  const {
    scholarMessages: messages,
    setScholarMessages: setMessages,
    clearScholarMessages,
    scholarDeepLink,
    clearScholarDeepLink,
    openSurahAtAyah,
    setActiveTab,
    showToast,
    signIn,
    syncServerAiUsage,
    recordScholarUsage,
    openMembershipModal,
    commandPaletteOpen,
    shortcutsModalOpen,
  } = useApp();
  const { config: remoteConfig } = useRemoteConfig();
  const { catalog, membership, scholar, hasDeepScholar, isSignedIn } = useEntitlements();
  const isOnline = useOnlineStatus();
  const tts = useTextToSpeech();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failedRequest, setFailedRequest] = useState<{
    question: string;
    attachments?: ScholarAttachment[];
    contextSettings?: ScholarContextSettings;
    context?: string;
    contextLabel?: string;
  } | null>(null);
  const threadScrollRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef<number>(messages.length);
  const messagesRef = useRef<ScholarMessage[]>(messages);
  messagesRef.current = messages;
  const activeAbortRef = useRef<AbortController | null>(null);

  const handleBack = useCallback(() => {
    if (onBack) {
      onBack();
    } else {
      setActiveTab('home');
    }
  }, [onBack, setActiveTab]);

  useEffect(() => {
    return () => {
      tts.stop();
      activeAbortRef.current?.abort();
    };
  }, [tts]);

  // Allow Esc to return cleanly when no modal/dialog or palette is open
  useBackOnEscape(!commandPaletteOpen && !shortcutsModalOpen, handleBack);

  const handleStop = useCallback(() => {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    setLoading(false);
    setStreamingMsgId(null);
  }, []);

  const handleNewChat = useCallback(() => {
    tts.stop();
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    setLoading(false);
    setStreamingMsgId(null);
    setFailedRequest(null);
    clearScholarMessages();
    setError(null);
    if (threadScrollRef.current) {
      threadScrollRef.current.scrollTop = 0;
    }
  }, [clearScholarMessages, tts]);

  const sendQuestion = async (
    questionText: string,
    attachments?: ScholarAttachment[],
    contextSettings?: ScholarContextSettings,
    context?: string,
    contextLabel?: string,
    options?: { isRetry?: boolean; replaceAssistantId?: string },
  ) => {
    const trimmed = questionText.trim();
    const hasAttachments = Boolean(attachments && attachments.length > 0);
    if ((!trimmed && !hasAttachments) || loading) return;

    if (!scholar.enabled) {
      setError('AI Scholar is temporarily paused by the administrator.');
      return;
    }

    if (!isSignedIn || scholar.reason === 'auth_required') {
      setError(null);
      void signIn();
      return;
    }

    if (!scholar.canUse) {
      if (catalog.premiumMembershipEnabled) {
        openMembershipModal('ai_scholar_qa');
      } else {
        setError('You have reached your daily AI Scholar allowance. It resets tomorrow.');
      }
      return;
    }

    if (!isOnline) {
      setError(
        'AI Scholar requires an internet connection. Your Quran, Hadith, Hifz, Prayer Times, and Tasbeeh remain available offline.',
      );
      return;
    }

    tts.stop();
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setError(null);
    setFailedRequest(null);

    const replaceAssistantId = options?.replaceAssistantId;
    const baseMessages = replaceAssistantId
      ? messagesRef.current.slice(0, Math.max(0, messagesRef.current.length - 2))
      : options?.isRetry
        ? messagesRef.current.slice(0, -1)
        : messagesRef.current;
    const priorHistory = baseMessages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    if (!options?.isRetry && !replaceAssistantId) {
      const userMsg: ScholarMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        content: trimmed || (hasAttachments ? `[Attached ${attachments!.length} reference(s)]` : ''),
        contextLabel,
        attachments: hasAttachments ? attachments : undefined,
        contextSettings: contextSettings ? { ...contextSettings } : undefined,
        createdAt: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
    }
    setLoading(true);
    setStreamingMsgId(null);

    let streamedAssistantId: string | null = null;
    try {
      const appCheckToken = await getOptionalAppCheckToken();
      const headers = await buildAuthorizedAiHeaders({
        'Content-Type': 'application/json',
        Accept: 'text/event-stream, application/json',
        ...(appCheckToken ? { 'X-Firebase-AppCheck': appCheckToken } : {}),
      });

      const isDeepStudy = Boolean(hasDeepScholar && contextSettings?.depth === 'deep');

      const response = await traceAsync(
        'ai_scholar_request',
        () =>
          fetch(getApiUrl('/api/ai/scholar'), {
            method: 'POST',
            headers,
            signal: controller.signal,
            body: JSON.stringify({
              message: trimmed,
              context: context || '',
              history: priorHistory,
              thinkingLevel: remoteConfig.aiScholarThinkingLevel,
              deepStudyMode: isDeepStudy,
              attachments: hasAttachments ? attachments : undefined,
              contextSettings: contextSettings ? contextSettings : undefined,
            }),
          }),
        { model: remoteConfig.aiScholarPrimaryModel },
      );

      const contentType = response.headers.get('content-type') ?? '';
      if (response.ok && contentType.includes('text/event-stream') && response.body) {
        const assistantId = `a_${Date.now()}`;
        let accumulated = '';
        let appended = false;

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        const flushFrame = (frame: string) => {
          const dataLines = frame
            .split('\n')
            .filter((l) => l.startsWith('data:'))
            .map((l) => l.slice(5).trim());
          if (dataLines.length === 0) return;

          const payloadStr = dataLines.join('\n');
          let payload: {
            delta?: string;
            done?: boolean;
            error?: string;
            usage?: Partial<AiDailyUsageRecord>;
          };
          try {
            payload = JSON.parse(payloadStr) as {
              delta?: string;
              done?: boolean;
              error?: string;
              usage?: Partial<AiDailyUsageRecord>;
            };
          } catch {
            return;
          }

          if (payload.error) {
            throw new Error(payload.error);
          }
          if (payload.usage) {
            syncServerAiUsage(payload.usage);
          }
          if (payload.delta) {
            accumulated += payload.delta;
            if (!appended) {
              appended = true;
              streamedAssistantId = assistantId;
              setStreamingMsgId(assistantId);
              const firstMsg: ScholarMessage = {
                id: assistantId,
                role: 'assistant',
                content: accumulated,
                createdAt: Date.now(),
              };
              setMessages((prev) =>
                replaceAssistantId
                  ? prev.map((m) => (m.id === replaceAssistantId ? firstMsg : m))
                  : [...prev, firstMsg],
              );
            } else {
              const snapshot = accumulated;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: snapshot } : m)),
              );
            }
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            flushFrame(frame);
          }
        }
        if (buffer.trim()) {
          flushFrame(buffer);
        }

        if (!accumulated.trim()) {
          throw new Error('No response was returned by AI Scholar. Please try again.');
        }
        recordScholarUsage();
        logAppEvent('ai_scholar_asked', { streaming: true });
        return;
      }

      let data: {
        answer?: string;
        error?: string;
        code?: string;
        featureId?: string;
        recommendedPackId?: string;
        usage?: Partial<AiDailyUsageRecord>;
      } = {};
      try {
        data = (await response.json()) as typeof data;
      } catch {
        data = {};
      }
      if (!response.ok || !data.answer) {
        if (data.code === 'PLUS_REQUIRED' || data.code === 'QUOTA_REACHED') {
          if (catalog.premiumMembershipEnabled) {
            openMembershipModal(data.recommendedPackId || data.featureId || 'ai_scholar_qa');
          }
        } else if (data.code === 'AUTH_REQUIRED') {
          showToast({
            title: 'Sign in required',
            description: 'Please sign in with Google to use AI Scholar.',
            variant: 'info',
          });
        }
        throw new Error(data.error || 'Could not reach AI Scholar.');
      }

      if (controller.signal.aborted) return;

      if (data.usage) {
        syncServerAiUsage(data.usage);
      }

      const assistantMsg: ScholarMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        createdAt: Date.now(),
      };
      setMessages((prev) =>
        replaceAssistantId
          ? prev.map((m) => (m.id === replaceAssistantId ? assistantMsg : m))
          : [...prev, assistantMsg],
      );
      recordScholarUsage();
      logAppEvent('ai_scholar_asked', { streaming: false });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (controller.signal.aborted) return;
      if (streamedAssistantId) {
        const dropId = streamedAssistantId;
        setMessages((prev) => prev.filter((m) => m.id !== dropId));
      }
      setFailedRequest({
        question: trimmed,
        attachments,
        contextSettings,
        context,
        contextLabel,
      });
      setError(
        err instanceof Error
          ? err.message
          : 'Something interrupted the research request. Please try again.',
      );
    } finally {
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
        setLoading(false);
        setStreamingMsgId(null);
      }
    }
  };

  const handleRetry = useCallback(() => {
    if (!failedRequest) return;
    void sendQuestion(
      failedRequest.question,
      failedRequest.attachments,
      failedRequest.contextSettings,
      failedRequest.context,
      failedRequest.contextLabel,
      { isRetry: true },
    );
  }, [failedRequest]);

  const handleRegenerate = useCallback(() => {
    const current = messagesRef.current;
    if (current.length < 2) return;
    const lastMsg = current[current.length - 1];
    const prevUserMsg = current[current.length - 2];
    if (lastMsg.role !== 'assistant' || prevUserMsg.role !== 'user') return;

    void sendQuestion(
      prevUserMsg.content,
      prevUserMsg.attachments,
      prevUserMsg.contextSettings,
      undefined,
      prevUserMsg.contextLabel,
      { replaceAssistantId: lastMsg.id },
    );
  }, []);

  useEffect(() => {
    if (scholarDeepLink) {
      const { prompt, context, label } = scholarDeepLink;
      clearScholarDeepLink();
      void sendQuestion(prompt, undefined, undefined, context, label);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scholarDeepLink]);

  useEffect(() => {
    if (isSignedIn) {
      setError(null);
    }
  }, [isSignedIn]);

  // Scroll inner conversation thread when new messages arrive or stream
  useEffect(() => {
    const el = threadScrollRef.current;
    const prevCount = prevMsgCountRef.current;
    prevMsgCountRef.current = messages.length;
    if (!el || messages.length === 0) return;

    const isNewMessage = messages.length > prevCount;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 180;

    if (isNewMessage) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else if ((streamingMsgId || loading) && isNearBottom) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, loading, streamingMsgId]);

  const showSoftQuotaWarning =
    isSignedIn && scholar.canUse && !scholar.isUnlimited && scholar.remainingToday <= 2;

  const quotaBanner = (
    <>
      {showSoftQuotaWarning && (
        <div className="rounded-[var(--ds-radius-control)] border border-gold/40 bg-subtle px-3.5 py-2 text-xs text-ink flex flex-wrap items-center justify-between gap-2">
          <span className="tabular-nums">
            <strong className="font-semibold text-gold">
              {scholar.remainingToday} free{' '}
              {scholar.remainingToday === 1 ? 'question' : 'questions'} left today
            </strong>{' '}
            <span className="text-ink-muted">· Resets at 00:00 UTC</span>
          </span>
          {catalog.premiumMembershipEnabled && (
            <button
              type="button"
              onClick={() => openMembershipModal('ai_scholar_qa')}
              className="min-h-[44px] sm:min-h-[28px] inline-flex items-center text-xs font-semibold text-accent hover:underline whitespace-nowrap cursor-pointer"
            >
              Explore {catalog.plusPlanTitle}
            </button>
          )}
        </div>
      )}

      {!scholar.canUse && (
        <SurfaceCard
          tone="custom"
          padding="none"
          className="border border-accent/30 bg-surface p-3 sm:p-3.5"
        >
          {scholar.reason === 'auth_required' ? (
            <SignInBenefitsCard
              catalog={catalog}
              isSignedIn={false}
              variant="compact"
              showDescriptions={false}
              onSignIn={() => void signIn()}
              secondaryAction={
                catalog.premiumMembershipEnabled ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openMembershipModal('ai_scholar_qa')}
                  >
                    <span>Compare Plans</span>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-ink">
                  {scholar.reason === 'plus_required'
                    ? `AI Scholar is part of ${catalog.plusPlanTitle}`
                    : `You used today's ${scholar.dailyLimit} free AI Scholar questions`}
                </p>
                <p className="type-micro sm:text-xs text-ink-muted mt-0.5">
                  {scholar.reason === 'plus_required'
                    ? 'Quran, Hadith, Explanation (Tafsir), and Memorization (Hifz) remain free forever.'
                    : 'Your daily free allowance resets at 00:00 UTC, or unlock unlimited Q&A with Plus.'}
                </p>
              </div>
              {catalog.premiumMembershipEnabled && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => openMembershipModal('ai_scholar_qa')}
                >
                  <Sparkle className="w-3.5 h-3.5" weight="fill" />
                  <span>View Plans</span>
                </Button>
              )}
            </div>
          )}
        </SurfaceCard>
      )}
    </>
  );

  if (!scholar.enabled) {
    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden text-ink">
        <ScholarHeader
          hasMessages={messages.length > 0}
          catalog={catalog}
          scholar={scholar}
          membership={membership}
          isSignedIn={isSignedIn}
          onOpenMembershipModal={openMembershipModal}
          onNewChat={handleNewChat}
        />
        <div className="flex-1 min-h-0 overflow-y-auto py-8">
          <div className="max-w-xl mx-auto">
            <EmptyState
              title="AI Scholar Temporarily Unavailable"
              description="AI Scholar is currently under maintenance. Quran Reader, Hadith Library, and Memorization (Hifz) remain available offline."
              action={
                <Button variant="primary" onClick={handleBack}>
                  Back to {backLabel}
                </Button>
              }
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden text-ink">
      <ScholarHeader
        hasMessages={messages.length > 0}
        catalog={catalog}
        scholar={scholar}
        membership={membership}
        isSignedIn={isSignedIn}
        onOpenMembershipModal={openMembershipModal}
        onNewChat={handleNewChat}
      />

      <ScholarMessageList
        messages={messages}
        loading={loading}
        streamingMsgId={streamingMsgId}
        onCopySuccess={() => showToast('Copied AI Scholar response')}
        onOpenVerse={openSurahAtAyah}
        onSendTopic={(prompt) => void sendQuestion(prompt)}
        onSendFollowUp={(prompt) => void sendQuestion(prompt)}
        onRegenerate={handleRegenerate}
        threadScrollRef={threadScrollRef}
        ttsActiveMsgId={tts.activeMessageId}
        ttsIsPlaying={tts.isPlaying}
        onToggleTts={(msgId, text) => tts.speak(msgId, text)}
      />

      <ScholarComposer
        input={input}
        onInputChange={setInput}
        onSend={(text, attachments, contextSettings) =>
          void sendQuestion(text, attachments, contextSettings)
        }
        loading={loading}
        onStop={handleStop}
        disabled={!scholar.canUse}
        deepStudyEntitled={hasDeepScholar}
        onOpenMembershipModal={() => openMembershipModal('deep_scholar')}
        error={error}
        onRetry={failedRequest ? handleRetry : null}
        quotaBanner={quotaBanner}
      />
    </div>
  );
};
