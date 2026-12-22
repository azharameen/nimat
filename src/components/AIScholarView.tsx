import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowClockwise,
  ArrowLeft,
  Check,
  Copy,
  Lock,
  PaperPlaneRight,
  Sparkle,
  Trash,
} from '@phosphor-icons/react';
import { useApp } from '../context/AppContext';
import { useRemoteConfig } from '../context/RemoteConfigContext';
import { useEntitlements } from '../hooks/useEntitlements';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { buildAuthorizedAiHeaders } from '../services/entitlementService';
import {
  getOptionalAppCheckToken,
  logAppEvent,
  traceAsync,
} from '../services/firebaseTelemetry';
import { splitVerseCitations } from '../services/readingHelpers';
import { getApiUrl } from '../utils/apiUrl';
import type { AiDailyUsageRecord, ScholarMessage } from '../types/app';
import { Button, EmptyState, SkeletonCard, SurfaceCard, Tooltip } from './ui';
import { SignInBenefitsCard } from './recitation/SignInBenefitsCard';

const STARTER_TOPICS = [
  {
    title: 'Patience & Calm in Hardship',
    prompt:
      'What does the Quran and authentic Hadith teach about finding calm and patience (Sabr) during difficult trials?',
  },
  {
    title: 'Virtues of Surah Al-Kahf on Friday',
    prompt:
      'Explain the authentic Hadiths and key themes of reading Surah Al-Kahf on Fridays.',
  },
  {
    title: 'Etiquettes of Sincere Dua',
    prompt:
      'What are the Sunnah etiquettes and best times for making Dua according to authentic Hadith and Quran?',
  },
  {
    title: 'Building a Sustainable Hifz Routine',
    prompt:
      'Share practical, Sunnah-aligned habits and classical scholarly advice for memorizing the Quran consistently.',
  },
];

type VerseClickHandler = (surahNumber: number, ayahNumber: number) => void;

function renderCitationsInPlainText(
  text: string,
  onOpenVerse: VerseClickHandler,
  keyPrefix: string,
): React.ReactNode {
  const segments = splitVerseCitations(text);
  return segments.map((seg, idx) => {
    if (seg.kind === 'text') {
      return <React.Fragment key={`${keyPrefix}_${idx}`}>{seg.text}</React.Fragment>;
    }
    return (
      <button
        key={`${keyPrefix}_${idx}`}
        type="button"
        onClick={() => onOpenVerse(seg.surahNumber, seg.ayahNumber)}
        title={`Read Surah ${seg.surahName} (${seg.surahNumber}:${seg.ayahNumber})`}
        aria-label={`Open Surah ${seg.surahName} verse ${seg.ayahNumber} in Quran Reader`}
        className="inline font-semibold tabular-nums text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent hover:text-accent/85 transition-colors cursor-pointer"
      >
        {seg.text}
      </button>
    );
  });
}

// Safe React structured formatter (zero dangerouslySetInnerHTML)
function renderFormattedScholarText(
  text: string,
  onOpenVerse: VerseClickHandler,
): React.ReactNode {
  const lines = text.split('\n');
  return (
    <div className="space-y-2.5 text-sm sm:text-[15px] leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;

        if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
          return (
            <h4 key={idx} className="font-display text-base font-semibold text-accent pt-2">
              {renderCitationsInPlainText(
                line.replace(/^#{1,3}\s+/, ''),
                onOpenVerse,
                `h_${idx}`,
              )}
            </h4>
          );
        }

        if (line.startsWith('- ') || line.startsWith('* ')) {
          const content = line.slice(2);
          return (
            <p key={idx} className="pl-4 relative text-ink-body">
              <span className="absolute left-0 text-gold">•</span>
              {renderInlineBold(content, onOpenVerse, `b_${idx}`)}
            </p>
          );
        }

        const numMatch = line.match(/^(\d+\.)\s+(.+)$/);
        if (numMatch) {
          return (
            <p key={idx} className="pl-6 relative text-ink-body">
              <span className="absolute left-0 font-semibold tabular-nums text-accent">
                {numMatch[1]}
              </span>
              {renderInlineBold(numMatch[2], onOpenVerse, `n_${idx}`)}
            </p>
          );
        }

        return (
          <p key={idx} className="text-ink-body">
            {renderInlineBold(line, onOpenVerse, `p_${idx}`)}
          </p>
        );
      })}
    </div>
  );
}

function renderInlineBold(
  text: string,
  onOpenVerse: VerseClickHandler,
  keyPrefix: string,
): React.ReactNode {
  const segments = text.split(/(\*\*[^*]+\*\*)/g);
  return segments.map((seg, i) => {
    if (seg.startsWith('**') && seg.endsWith('**')) {
      return (
        <strong key={`${keyPrefix}_s_${i}`} className="font-semibold text-ink">
          {renderCitationsInPlainText(seg.slice(2, -2), onOpenVerse, `${keyPrefix}_sb_${i}`)}
        </strong>
      );
    }
    return (
      <React.Fragment key={`${keyPrefix}_t_${i}`}>
        {renderCitationsInPlainText(seg, onOpenVerse, `${keyPrefix}_tb_${i}`)}
      </React.Fragment>
    );
  });
}

const FOLLOW_UP_PROMPTS = [
  {
    label: 'Cite related Quran verses',
    prompt: 'Please cite 2–3 additional related Quranic verses (with Surah:Ayah) that reinforce this topic.',
  },
  {
    label: 'Give practical daily steps',
    prompt: 'Summarize 3 practical, Sunnah-aligned daily steps I can apply from this guidance.',
  },
] as const;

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

  const [input, setInput] = useState('');
  const [deepStudyMode, setDeepStudyMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failedRequest, setFailedRequest] = useState<{
    question: string;
    context?: string;
    contextLabel?: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const threadScrollRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef<number>(messages.length);
  const messagesRef = useRef<ScholarMessage[]>(messages);
  messagesRef.current = messages;
  const activeAbortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const handleBack = useCallback(() => {
    if (onBack) {
      onBack();
    } else {
      setActiveTab('home');
    }
  }, [onBack, setActiveTab]);

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Allow Esc to return cleanly when no modal/dialog or palette is open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (commandPaletteOpen || shortcutsModalOpen) return;
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT')) {
        active.blur();
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;
      handleBack();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandPaletteOpen, shortcutsModalOpen, handleBack]);

  const handleCopyMessage = async (msg: ScholarMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      showToast('Copied AI Scholar response');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast('Unable to copy to clipboard on this browser.');
    }
  };

  const sendQuestion = async (
    questionText: string,
    context?: string,
    contextLabel?: string,
    options?: { isRetry?: boolean },
  ) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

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

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setError(null);
    setFailedRequest(null);

    const baseMessages = options?.isRetry
      ? messagesRef.current.slice(0, -1)
      : messagesRef.current;
    const priorHistory = baseMessages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    if (!options?.isRetry) {
      const userMsg: ScholarMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        content: trimmed,
        contextLabel,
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
              deepStudyMode: hasDeepScholar && deepStudyMode,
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
              setMessages((prev) => [...prev, firstMsg]);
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
      setMessages((prev) => [...prev, assistantMsg]);
      recordScholarUsage();
      logAppEvent('ai_scholar_asked', { streaming: false });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (controller.signal.aborted) return;
      if (streamedAssistantId) {
        const dropId = streamedAssistantId;
        setMessages((prev) => prev.filter((m) => m.id !== dropId));
      }
      setFailedRequest({ question: trimmed, context, contextLabel });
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

  useEffect(() => {
    if (scholarDeepLink) {
      const { prompt, context, label } = scholarDeepLink;
      clearScholarDeepLink();
      void sendQuestion(prompt, context, label);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scholarDeepLink]);

  useEffect(() => {
    if (isSignedIn) {
      setError(null);
    }
  }, [isSignedIn]);

  // Scroll ONLY the inner conversation thread when new messages arrive or stream — never window!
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

  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id;

  const headerBar = (
    <header
      aria-label="AI Scholar header"
      className="shrink-0 pt-safe bg-canvas/95 backdrop-blur-md border-b border-hairline z-[var(--ds-z-bar)]"
    >
      <div className="h-[var(--app-header-h)] max-w-[1180px] mx-auto px-[var(--ds-gutter-x)] flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Tooltip content={`Back to ${backLabel}`} shortcut="Esc" side="bottom" className="shrink-0">
            <button
              type="button"
              onClick={handleBack}
              aria-label={`Back to ${backLabel}`}
              className="min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-[var(--ds-radius-control)] border border-hairline bg-surface hover:bg-subtle hover:border-hairline-strong text-xs font-medium text-ink inline-flex items-center gap-1.5 whitespace-nowrap transition-colors active:scale-[0.98]"
            >
              <ArrowLeft className="w-4 h-4 text-accent shrink-0" />
              <span className="hidden sm:inline max-w-[140px] truncate">{backLabel}</span>
              <span className="sm:hidden">Back</span>
            </button>
          </Tooltip>

          <div className="w-px h-5 bg-hairline shrink-0" aria-hidden="true" />

          <div className="flex items-center gap-2 min-w-0">
            <Sparkle className="w-4 h-4 text-accent shrink-0" weight="duotone" />
            <h1 className="font-display text-sm sm:text-base font-semibold text-ink truncate">
              AI Scholar
            </h1>
            <span className="hidden md:inline text-xs text-ink-muted whitespace-nowrap">
              · Islamic Q&amp;A
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {catalog.premiumMembershipEnabled && (
            <Tooltip content="Daily AI Scholar Allowance & Plans" side="bottom">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => openMembershipModal('ai_scholar_qa')}
                className="whitespace-nowrap"
              >
                <Sparkle className="w-3.5 h-3.5 text-accent" weight="fill" />
                <span className="tabular-nums type-micro text-inherit sm:text-xs">
                  {!isSignedIn
                    ? 'Sign In'
                    : scholar.isUnlimited
                      ? membership.effectiveTier === 'premium'
                        ? 'Plus · Unlimited'
                        : 'Unlimited'
                      : scholar.reason === 'plus_required'
                        ? 'Plus Only'
                        : `${scholar.remainingToday}/${scholar.dailyLimit} left`}
                </span>
              </Button>
            </Tooltip>
          )}
          {messages.length > 0 && (
            <Tooltip content="Start a new conversation" side="bottom">
              <Button
                variant="secondary"
                size="sm"
                aria-label="Start a new chat"
                onClick={() => {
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
                }}
              >
                <Trash className="w-4 h-4" />
                <span className="hidden sm:inline">New Chat</span>
              </Button>
            </Tooltip>
          )}
        </div>
      </div>
    </header>
  );

  if (!scholar.enabled) {
    return (
      <div className="h-dvh overflow-hidden flex flex-col bg-canvas text-ink">
        {headerBar}
        <div className="flex-1 min-h-0 overflow-y-auto px-[var(--ds-gutter-x)] py-8">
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
    <div className="h-dvh overflow-hidden flex flex-col bg-canvas text-ink">
      {headerBar}

      {/* Independently Scrollable Centered Editorial Conversation Thread */}
      <div
        ref={threadScrollRef}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain ds-scrollbar"
      >
        <div className="max-w-3xl mx-auto px-[var(--ds-gutter-x)] py-5 sm:py-7">
          {messages.length === 0 ? (
            <div className="space-y-6 pt-2 sm:pt-8">
              <div className="text-center space-y-2.5 max-w-xl mx-auto">
                <p className="text-xs text-ink-muted">
                  Quran · Authentic Hadith (Kutub al-Sittah) · Classical Scholarship
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink tracking-tight text-balance">
                  Ask a question grounded in authentic sources.
                </h2>
                <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                  Receive cited Quran verses and authentic Hadith for study and reflection. For binding legal verdicts (fatwa), always consult a qualified local scholar.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_TOPICS.map((topic) => (
                  <button
                    key={topic.title}
                    type="button"
                    onClick={() => void sendQuestion(topic.prompt)}
                    className="text-left p-4 rounded-[var(--ds-radius-card)] bg-surface border border-hairline hover:border-accent/45 hover:bg-elevated transition-all active:scale-[0.98]"
                  >
                    <p className="text-sm font-semibold text-ink">{topic.title}</p>
                    <p className="mt-1 text-xs text-ink-muted leading-relaxed">{topic.prompt}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4 pb-4">
              {messages.map((msg) => {
                const isLatestAssistant = msg.role === 'assistant' && msg.id === lastAssistantId;
                const isCopied = copiedId === msg.id;
                return (
                  <SurfaceCard
                    key={msg.id}
                    tone="custom"
                    padding="none"
                    className={`border p-4 sm:p-5 ${
                      msg.role === 'user'
                        ? 'bg-accent/10 border-accent/25 ml-auto max-w-[88%] sm:max-w-xl'
                        : 'bg-surface border-hairline w-full'
                    }`}
                  >
                    <div className="flex items-center flex-wrap gap-1.5 text-xs text-ink-muted mb-2">
                      {msg.role === 'assistant' && (
                        <Sparkle className="w-4 h-4 text-accent shrink-0" weight="duotone" />
                      )}
                      <span className="font-semibold text-ink">
                        {msg.role === 'user' ? 'You' : 'AI Scholar'}
                      </span>
                      {msg.contextLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-accent">{msg.contextLabel}</span>
                        </>
                      )}
                    </div>

                    {msg.role === 'user' ? (
                      <p className="text-sm sm:text-[15px] text-ink leading-relaxed whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                    ) : (
                      <div className="max-w-[68ch]">
                        {renderFormattedScholarText(msg.content, openSurahAtAyah)}
                      </div>
                    )}

                    {msg.role === 'assistant' && (
                      <div className="mt-3.5 pt-2.5 border-t border-hairline flex flex-wrap items-center justify-between gap-2">
                        <Tooltip content="Copy answer text" side="top">
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg)}
                            className="min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-[var(--ds-radius-control)] text-xs font-medium text-ink-muted hover:text-ink hover:bg-subtle inline-flex items-center gap-1.5 transition-colors"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-accent" weight="bold" />
                                <span className="text-accent">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </Tooltip>

                        {isLatestAssistant && !loading && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {FOLLOW_UP_PROMPTS.map((followUp) => (
                              <button
                                key={followUp.label}
                                type="button"
                                onClick={() => void sendQuestion(followUp.prompt)}
                                className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-[var(--ds-radius-control)] bg-canvas border border-hairline hover:border-accent/45 text-xs font-medium text-ink-muted hover:text-accent transition-colors"
                              >
                                {followUp.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </SurfaceCard>
                );
              })}

              {loading && !streamingMsgId && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-accent px-1">
                    Gathering Quranic &amp; authentic Hadith references…
                  </p>
                  <SkeletonCard lines={3} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Pinned Safe-Area Bottom Composer */}
      <footer className="shrink-0 border-t border-hairline bg-canvas/95 backdrop-blur-md pb-safe">
        <div className="max-w-3xl mx-auto px-[var(--ds-gutter-x)] py-2.5 sm:py-3 space-y-2">
          {error && (
            <div className="rounded-[var(--ds-radius-control)] border border-danger/30 bg-danger/10 px-3.5 py-2 text-xs text-danger flex items-center justify-between gap-3">
              <span className="min-w-0">{error}</span>
              {failedRequest && !loading && (
                <button
                  type="button"
                  onClick={() =>
                    void sendQuestion(
                      failedRequest.question,
                      failedRequest.context,
                      failedRequest.contextLabel,
                      { isRetry: true },
                    )
                  }
                  className="min-h-[40px] sm:min-h-[32px] px-2.5 py-1 rounded-[var(--ds-radius-inset)] bg-surface border border-danger/35 text-danger font-semibold hover:bg-danger/10 inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <ArrowClockwise className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          {showSoftQuotaWarning && (
            <div className="rounded-[var(--ds-radius-control)] border border-gold/40 bg-subtle px-3.5 py-2 text-xs text-ink flex flex-wrap items-center justify-between gap-2">
              <span className="tabular-nums">
                <strong className="font-semibold text-gold">
                  {scholar.remainingToday} free {scholar.remainingToday === 1 ? 'question' : 'questions'} left today
                </strong>{' '}
                <span className="text-ink-muted">· Resets at 00:00 UTC</span>
              </span>
              {catalog.premiumMembershipEnabled && (
                <button
                  type="button"
                  onClick={() => openMembershipModal('ai_scholar_qa')}
                  className="min-h-[36px] sm:min-h-[28px] text-xs font-semibold text-accent hover:underline whitespace-nowrap"
                >
                  Explore {catalog.plusPlanTitle}
                </button>
              )}
            </div>
          )}

          {!scholar.canUse && (
            <SurfaceCard tone="custom" padding="none" className="border border-accent/30 bg-surface p-3 sm:p-3.5">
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

          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <Tooltip
              content="Enable deeper Arabic root words, rhetoric (Balagah), and multi-school (Madhhab) notes"
              side="top"
            >
              <button
                type="button"
                onClick={() => {
                  if (!isSignedIn) {
                    void signIn();
                    return;
                  }
                  if (!hasDeepScholar && catalog.premiumMembershipEnabled) {
                    openMembershipModal('deep_scholar');
                    return;
                  }
                  setDeepStudyMode((v) => !v);
                }}
                aria-pressed={hasDeepScholar && deepStudyMode}
                className={`min-h-[38px] sm:min-h-[32px] px-2.5 py-1 rounded-[var(--ds-radius-control)] border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  hasDeepScholar && deepStudyMode
                    ? 'bg-accent text-accent-ink border-transparent'
                    : 'bg-surface border-hairline-strong text-ink-muted hover:text-ink'
                }`}
              >
                {!hasDeepScholar && catalog.premiumMembershipEnabled ? (
                  <Lock className="w-3.5 h-3.5 text-accent" />
                ) : (
                  <Sparkle className="w-3.5 h-3.5" weight={deepStudyMode ? 'fill' : 'duotone'} />
                )}
                <span>
                  Deep Study (Roots &amp; Rulings)
                  {!hasDeepScholar && catalog.premiumMembershipEnabled
                    ? ' · Add-On'
                    : deepStudyMode
                      ? ' · On'
                      : ''}
                </span>
              </button>
            </Tooltip>
            <span className="hidden sm:inline type-micro">
              Educational study aid — consult a qualified scholar for legal verdicts (fatwa).
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(input);
            }}
            className="rounded-[var(--ds-radius-card)] bg-surface border border-hairline-strong focus-within:border-accent/60 p-1.5 sm:p-2 flex items-end gap-2 transition-colors"
          >
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendQuestion(input);
                }
              }}
              aria-label="Ask AI Scholar a question"
              placeholder="Ask about a Quran verse, Hadith, Arabic root, or Islamic ruling…"
              className="flex-1 min-w-0 resize-none bg-transparent px-2.5 py-2 text-sm text-ink placeholder:text-ink-muted/75 focus:outline-none min-h-[42px] max-h-32"
            />
            <Tooltip content="Send question" shortcut="Enter" side="top" className="shrink-0">
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={loading || !input.trim()}
                aria-label="Send question to AI Scholar"
                className="px-3.5 sm:px-4 shrink-0"
              >
                <PaperPlaneRight className="w-4 h-4" weight="fill" />
                <span className="hidden sm:inline">Ask</span>
              </Button>
            </Tooltip>
          </form>
        </div>
      </footer>
    </div>
  );
};
