import React, { useMemo } from 'react';
import {
  ArrowsClockwise,
  Sparkle,
  SpeakerHigh,
  Stop,
} from '@phosphor-icons/react';
import type { ScholarMessage } from '../../types/navigation';
import {
  ChatBubble,
  ChatMessage,
  ChatMessageAction,
  ChatMessageActions,
  ChatMessageHeader,
  CopyButton,
  FollowUpList,
  SourcesPanel,
  StreamingStatus,
} from '../ui';
import { extractQuranCitations } from './scholarCitations';
import { ScholarMarkdownRenderer, type VerseClickHandler } from './ScholarMarkdownRenderer';
import { FOLLOW_UP_PROMPTS } from './types';

export interface ScholarAssistantMessageProps {
  message: ScholarMessage;
  isLatest: boolean;
  isStreaming: boolean;
  onOpenVerse: VerseClickHandler;
  onSelectPrompt?: (prompt: string) => void;
  onRegenerate?: () => void;
  onCopySuccess?: () => void;
  isPlayingAudio?: boolean;
  onToggleAudio?: (messageId: string, text: string) => void;
}

export const ScholarAssistantMessage: React.FC<ScholarAssistantMessageProps> = ({
  message,
  isLatest,
  isStreaming,
  onOpenVerse,
  onSelectPrompt,
  onRegenerate,
  onCopySuccess,
  isPlayingAudio = false,
  onToggleAudio,
}) => {
  const sources = useMemo(() => {
    const parsed = extractQuranCitations(message.content);
    return parsed.map((c) => ({
      id: c.id,
      label: c.label,
      sublabel: c.sublabel,
      onClick: () => onOpenVerse(c.surahNumber, c.ayahNumber),
    }));
  }, [message.content, onOpenVerse]);

  const followUpQuestions = useMemo(
    () => FOLLOW_UP_PROMPTS.map((item) => item.prompt),
    [],
  );

  return (
    <ChatMessage role="assistant" align="start" className="w-full">
      <ChatMessageHeader
        leading={
          <span className="w-6 h-6 rounded-full bg-accent/12 border border-accent/25 flex items-center justify-center">
            <Sparkle className="w-3.5 h-3.5 text-accent" weight="duotone" aria-hidden="true" />
          </span>
        }
        title="AI Scholar"
        meta={isStreaming ? undefined : 'Cited Study Response'}
        trailing={isStreaming ? <StreamingStatus label="Writing response…" active /> : undefined}
      />

      <ChatBubble variant="editorial" className="pl-0 sm:pl-8 w-full max-w-[70ch]">
        <ScholarMarkdownRenderer content={message.content} onOpenVerse={onOpenVerse} />

        {!isStreaming && sources.length > 0 && (
          <SourcesPanel
            sources={sources}
            title={`Sources · ${sources.length}`}
            defaultOpen={false}
          />
        )}

        <ChatMessageActions className="pt-1">
          <CopyButton
            value={message.content}
            label="Copy"
            copiedLabel="Copied"
            size="xs"
            onCopied={onCopySuccess}
          />

          {onToggleAudio && (
            <ChatMessageAction
              icon={
                isPlayingAudio ? (
                  <Stop className="w-3.5 h-3.5" weight="fill" />
                ) : (
                  <SpeakerHigh className="w-3.5 h-3.5" />
                )
              }
              label={isPlayingAudio ? 'Stop' : 'Read aloud'}
              active={isPlayingAudio}
              onClick={() => onToggleAudio(message.id, message.content)}
              aria-label={isPlayingAudio ? 'Stop reading answer aloud' : 'Read answer aloud'}
            />
          )}

          {isLatest && !isStreaming && onRegenerate && (
            <ChatMessageAction
              icon={<ArrowsClockwise className="w-3.5 h-3.5" />}
              label="Regenerate"
              onClick={onRegenerate}
              aria-label="Regenerate this AI Scholar answer"
            />
          )}
        </ChatMessageActions>

        {isLatest && !isStreaming && onSelectPrompt && (
          <FollowUpList
            items={followUpQuestions}
            onSelect={onSelectPrompt}
            label="Continue exploring"
          />
        )}
      </ChatBubble>
    </ChatMessage>
  );
};
