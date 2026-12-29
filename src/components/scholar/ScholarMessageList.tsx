import React from 'react';
import { BookOpen, Compass, Scales, Sparkle } from '@phosphor-icons/react';
import type { ScholarMessage } from '../../types/app';
import {
  ChatContainer,
  PromptGrid,
  PromptGridItem,
  StreamingStatus,
} from '../ui';
import { STARTER_TOPICS } from './types';
import { ScholarUserMessage } from './ScholarUserMessage';
import { ScholarAssistantMessage } from './ScholarAssistantMessage';

const STARTER_ICONS = [BookOpen, Scales, Compass, Sparkle] as const;

export interface ScholarMessageListProps {
  messages: ScholarMessage[];
  loading: boolean;
  streamingMsgId: string | null;
  onCopySuccess?: () => void;
  onOpenVerse: (surahNumber: number, ayahNumber: number) => void;
  onSendTopic: (prompt: string) => void;
  onSendFollowUp: (prompt: string) => void;
  onRegenerate?: () => void;
  threadScrollRef?: React.RefObject<HTMLDivElement | null>;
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
  onRegenerate,
  ttsActiveMsgId,
  ttsIsPlaying,
  onToggleTts,
}) => {
  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id;
  const lastMessage = messages[messages.length - 1];
  const userCount = messages.filter((m) => m.role === 'user').length;
  const autoScrollKey = `${messages.length}:${lastMessage?.content.length ?? 0}:${loading ? 1 : 0}`;

  return (
    <ChatContainer
      ariaLabel="AI Scholar conversation"
      autoScrollKey={autoScrollKey}
      forceScrollKey={userCount}
      innerClassName="max-w-3xl mx-auto px-3 sm:px-6 py-4 sm:py-6"
    >
      {messages.length === 0 ? (
        <div className="space-y-6 pt-3 sm:pt-10 pb-6">
          <div className="text-center space-y-2.5 max-w-xl mx-auto">
            <p className="type-micro font-medium text-accent">
              Quran · Authentic Hadith · Classical Scholarship
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink tracking-tight text-balance">
              Ask a question grounded in authentic sources.
            </h2>
            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
              Receive cited verses and Hadith for study and reflection. For binding legal
              rulings (fatwa), always consult a qualified local scholar.
            </p>
          </div>

          <PromptGrid columns={2}>
            {STARTER_TOPICS.map((topic, idx) => {
              const Icon = STARTER_ICONS[idx % STARTER_ICONS.length];
              return (
                <PromptGridItem
                  key={topic.title}
                  icon={<Icon className="w-4 h-4" weight="duotone" />}
                  title={topic.title}
                  description={topic.prompt}
                  onClick={() => onSendTopic(topic.prompt)}
                />
              );
            })}
          </PromptGrid>
        </div>
      ) : (
        <div className="space-y-6">
          {messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <ScholarUserMessage
                  key={msg.id}
                  message={msg}
                  onOpenVerse={onOpenVerse}
                  onCopySuccess={onCopySuccess}
                />
              );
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
                onRegenerate={isLatestAssistant && !loading ? onRegenerate : undefined}
                isPlayingAudio={ttsActiveMsgId === msg.id && Boolean(ttsIsPlaying)}
                onToggleAudio={onToggleTts}
              />
            );
          })}

          {loading && !streamingMsgId && (
            <div className="pt-1 pl-0 sm:pl-8 animate-fade-in">
              <StreamingStatus
                label="Gathering Quran & authentic Hadith references…"
                active
              />
            </div>
          )}
        </div>
      )}
    </ChatContainer>
  );
};
