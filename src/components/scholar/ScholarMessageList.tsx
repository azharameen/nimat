import React from 'react';
import type { ScholarMessage } from '../../types/app';
import { SkeletonCard } from '../ui';
import { STARTER_TOPICS } from './types';
import { ScholarUserMessage } from './ScholarUserMessage';
import { ScholarAssistantMessage } from './ScholarAssistantMessage';

export interface ScholarMessageListProps {
  messages: ScholarMessage[];
  loading: boolean;
  streamingMsgId: string | null;
  onCopySuccess?: () => void;
  onOpenVerse: (surahNumber: number, ayahNumber: number) => void;
  onSendTopic: (prompt: string) => void;
  onSendFollowUp: (prompt: string) => void;
  threadScrollRef: React.RefObject<HTMLDivElement | null>;
  ttsActiveMsgId?: string | null;
  ttsIsPlaying?: boolean;
  onToggleTts?: (msgId: string, text: string) => void;
}

export const ScholarMessageList: React.FC<ScholarMessageListProps> = ({
  messages,
  loading,
  streamingMsgId,
  onCopySuccess,
  onOpenVerse,
  onSendTopic,
  onSendFollowUp,
  threadScrollRef,
  ttsActiveMsgId,
  ttsIsPlaying,
  onToggleTts,
}) => {
  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id;

  return (
    <div
      ref={threadScrollRef}
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain ds-scrollbar px-1"
    >
      <div className="max-w-3xl mx-auto py-3 sm:py-5">
        {messages.length === 0 ? (
          <div className="space-y-6 pt-2 sm:pt-8">
            <div className="text-center space-y-2.5 max-w-xl mx-auto">
              <p className="type-micro uppercase tracking-wider text-accent font-semibold">
                Quran · Authentic Hadith (Kutub al-Sittah) · Classical Scholarship
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink tracking-tight text-balance">
                Ask a question grounded in authentic sources.
              </h2>
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                Receive cited Quran verses and authentic Hadith for study and reflection. For binding
                legal verdicts (fatwa), always consult a qualified local scholar.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {STARTER_TOPICS.map((topic) => (
                <button
                  key={topic.title}
                  type="button"
                  onClick={() => onSendTopic(topic.prompt)}
                  className="text-left p-4 rounded-[var(--ds-radius-card)] bg-surface border border-hairline hover:border-accent/45 hover:bg-elevated transition-all active:scale-[0.98] group cursor-pointer"
                >
                  <p className="text-sm font-semibold text-ink group-hover:text-accent transition-colors">
                    {topic.title}
                  </p>
                  <p className="text-xs text-ink-muted mt-1 line-clamp-2 leading-relaxed">
                    {topic.prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => {
              if (msg.role === 'user') {
                return <ScholarUserMessage key={msg.id} message={msg} />;
              }
              const isLatestAssistant = msg.id === lastAssistantId;
              const isStreaming = streamingMsgId === msg.id;

              return (
                <ScholarAssistantMessage
                  key={msg.id}
                  message={msg}
                  isStreaming={isStreaming}
                  onCopySuccess={onCopySuccess}
                  onOpenVerse={onOpenVerse}
                  isLatest={isLatestAssistant && !loading}
                  onSelectPrompt={onSendFollowUp}
                  isPlayingAudio={ttsActiveMsgId === msg.id && Boolean(ttsIsPlaying)}
                  onToggleAudio={onToggleTts}
                />
              );
            })}

            {loading && !streamingMsgId && (
              <div className="space-y-2 pt-2 animate-fade-in">
                <p className="text-xs font-medium text-accent px-1 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-accent animate-ping" />
                  Gathering Quranic &amp; authentic Hadith references…
                </p>
                <SkeletonCard lines={3} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
