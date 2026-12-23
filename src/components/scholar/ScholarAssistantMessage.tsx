import React, { useState } from 'react';
import {
  Check,
  Copy,
  Sparkle,
  SpeakerHigh,
  Stop,
} from '@phosphor-icons/react';
import type { ScholarMessage } from '../../types/navigation';
import { Tooltip } from '../ui';
import { ScholarMarkdownRenderer, type VerseClickHandler } from './ScholarMarkdownRenderer';
import { FOLLOW_UP_PROMPTS } from './types';

export interface ScholarAssistantMessageProps {
  message: ScholarMessage;
  isLatest: boolean;
  isStreaming: boolean;
  onOpenVerse: VerseClickHandler;
  onSelectPrompt?: (prompt: string) => void;
  onCopySuccess?: () => void;
  // Audio Speech synthesis integration
  isPlayingAudio?: boolean;
  onToggleAudio?: (messageId: string, text: string) => void;
}

export const ScholarAssistantMessage: React.FC<ScholarAssistantMessageProps> = ({
  message,
  isLatest,
  isStreaming,
  onOpenVerse,
  onSelectPrompt,
  onCopySuccess,
  isPlayingAudio = false,
  onToggleAudio,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      onCopySuccess?.();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="w-full flex items-start gap-2.5 sm:gap-3.5">
      {/* Scholar Avatar */}
      <div className="w-8 h-8 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center shrink-0 mt-1 shadow-xs">
        <Sparkle className="w-4 h-4 text-accent" weight="duotone" />
      </div>

      {/* Message Content Container */}
      <div className="flex-1 min-w-0 space-y-2">
        <div className="rounded-[var(--ds-radius-card)] rounded-tl-xs border border-hairline bg-surface p-4 sm:p-5 text-ink shadow-xs">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-hairline text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-ink">
              <span>AI Scholar</span>
              <span className="type-micro font-normal text-ink-muted">· Islamic Q&amp;A</span>
            </div>

            {isStreaming && (
              <span className="inline-flex items-center gap-1 type-micro font-medium text-accent">
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                <span>Streaming response…</span>
              </span>
            )}
          </div>

          {/* Formatted Markdown Body */}
          <div className="max-w-[70ch]">
            <ScholarMarkdownRenderer
              content={message.content}
              onOpenVerse={onOpenVerse}
            />
          </div>

          {/* Action Toolbar */}
          <div className="mt-4 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Copy Button */}
              <Tooltip content="Copy answer text" side="top">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  aria-label="Copy answer to clipboard"
                  className="min-h-[36px] sm:min-h-[32px] px-2.5 py-1 rounded-[var(--ds-radius-control)] text-xs font-medium text-ink-muted hover:text-ink hover:bg-subtle inline-flex items-center gap-1.5 transition-colors border border-transparent hover:border-hairline"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-accent" weight="bold" />
                      <span className="text-accent font-semibold">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </Tooltip>

              {/* Read Aloud (Text-to-Speech) Button */}
              {onToggleAudio && (
                <Tooltip
                  content={isPlayingAudio ? 'Stop speech playback' : 'Read answer aloud'}
                  side="top"
                >
                  <button
                    type="button"
                    onClick={() => onToggleAudio(message.id, message.content)}
                    aria-label={isPlayingAudio ? 'Stop reading answer aloud' : 'Read answer aloud'}
                    className={`min-h-[36px] sm:min-h-[32px] px-2.5 py-1 rounded-[var(--ds-radius-control)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors border ${
                      isPlayingAudio
                        ? 'bg-accent/15 border-accent text-accent font-semibold'
                        : 'text-ink-muted hover:text-ink hover:bg-subtle border-transparent hover:border-hairline'
                    }`}
                  >
                    {isPlayingAudio ? (
                      <>
                        <Stop className="w-3.5 h-3.5" weight="fill" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <SpeakerHigh className="w-3.5 h-3.5" />
                        <span>Read Aloud</span>
                      </>
                    )}
                  </button>
                </Tooltip>
              )}
            </div>

            {/* Follow-up Prompts (Only for latest message when not streaming) */}
            {isLatest && !isStreaming && onSelectPrompt && (
              <div className="flex flex-wrap items-center gap-1.5">
                {FOLLOW_UP_PROMPTS.map((followUp) => (
                  <button
                    key={followUp.label}
                    type="button"
                    onClick={() => onSelectPrompt(followUp.prompt)}
                    className="min-h-[34px] sm:min-h-[30px] px-2.5 py-1 rounded-[var(--ds-radius-control)] bg-canvas border border-hairline hover:border-accent/50 text-xs font-medium text-ink-muted hover:text-accent transition-colors active:scale-[0.98]"
                  >
                    {followUp.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
