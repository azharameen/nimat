import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  FileText,
  Image as ImageIcon,
  User,
} from '@phosphor-icons/react';
import type { ScholarMessage } from '../../types/navigation';
import { BottomSheet, Tooltip } from '../ui';
import { MADHHAB_CONFIG, DEPTH_CONFIG } from './types';

export interface ScholarUserMessageProps {
  message: ScholarMessage;
  onOpenVerse?: (surahNumber: number, ayahNumber: number) => void;
  onCopySuccess?: () => void;
}

export const ScholarUserMessage: React.FC<ScholarUserMessageProps> = ({
  message,
  onOpenVerse,
  onCopySuccess,
}) => {
  const [copied, setCopied] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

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

  const madhhabLabel = message.contextSettings?.madhhab
    ? MADHHAB_CONFIG.find((m) => m.id === message.contextSettings?.madhhab)?.shortLabel
    : null;

  const depthLabel = message.contextSettings?.depth
    ? DEPTH_CONFIG.find((d) => d.id === message.contextSettings?.depth)?.shortLabel
    : null;

  return (
    <div className="flex flex-col items-end space-y-1.5 max-w-[92%] sm:max-w-xl ml-auto">
      {/* User Message Bubble */}
      <div className="w-full rounded-[var(--ds-radius-card)] rounded-br-xs border border-accent/30 bg-accent/10 p-3.5 sm:p-4 text-ink shadow-xs">
        {/* Header: User label & Context tags */}
        <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-accent/20 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-accent truncate">
            <User className="w-3.5 h-3.5 shrink-0" weight="bold" />
            <span>You</span>
            {message.contextLabel && (
              <>
                <span className="text-ink-muted">·</span>
                <span className="text-ink truncate">{message.contextLabel}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {madhhabLabel && (
              <span className="type-micro font-medium px-1.5 py-0.5 rounded-[var(--ds-radius-inset)] bg-accent/15 text-accent border border-accent/25">
                {madhhabLabel}
              </span>
            )}
            {depthLabel && (
              <span className="type-micro font-medium px-1.5 py-0.5 rounded-[var(--ds-radius-inset)] bg-subtle text-ink-muted border border-hairline">
                {depthLabel}
              </span>
            )}
            <Tooltip content="Copy your question" side="top">
              <button
                type="button"
                onClick={() => void handleCopy()}
                aria-label="Copy message text"
                className="w-7 h-7 flex items-center justify-center rounded-[var(--ds-radius-control)] text-ink-muted hover:text-ink hover:bg-accent/20 transition-colors"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-accent" weight="bold" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Attached Scripture Context Pill */}
        {message.attachments?.some((a) => a.type === 'scripture') && (
          <div className="mb-2.5 space-y-1.5">
            {message.attachments
              .filter((a) => a.type === 'scripture')
              .map((att) => (
                <div
                  key={att.id}
                  className="rounded-[var(--ds-radius-inset)] bg-surface border border-accent/30 p-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 font-medium text-accent">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5 shrink-0" weight="duotone" />
                      <span>{att.name}</span>
                    </span>
                    {att.scriptureRef && onOpenVerse && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenVerse(
                            att.scriptureRef!.surahNumber,
                            att.scriptureRef!.ayahNumber,
                          )
                        }
                        className="type-micro text-accent underline hover:opacity-85"
                      >
                        View in Quran
                      </button>
                    )}
                  </div>
                  {att.data && (
                    <p className="type-micro text-ink-muted line-clamp-2 leading-relaxed">
                      {att.data}
                    </p>
                  )}
                </div>
              ))}
          </div>
        )}

        {/* Attached Images */}
        {message.attachments?.some((a) => a.type === 'image') && (
          <div className="mb-2.5 flex flex-wrap gap-2">
            {message.attachments
              .filter((a) => a.type === 'image')
              .map((att) => (
                <button
                  key={att.id}
                  type="button"
                  onClick={() => setSelectedImage(att.previewUrl || `data:${att.mimeType || 'image/jpeg'};base64,${att.data}`)}
                  className="group relative rounded-[var(--ds-radius-inset)] overflow-hidden border border-hairline hover:border-accent transition-all"
                >
                  <img
                    src={att.previewUrl || `data:${att.mimeType || 'image/jpeg'};base64,${att.data}`}
                    alt={att.name}
                    className="w-20 h-20 sm:w-24 sm:h-24 object-cover"
                  />
                  <div className="absolute inset-0 bg-ink/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <ImageIcon className="w-5 h-5 text-surface" weight="bold" />
                  </div>
                </button>
              ))}
          </div>
        )}

        {/* Attached Text Documents */}
        {message.attachments?.some((a) => a.type === 'document') && (
          <div className="mb-2.5 space-y-1.5">
            {message.attachments
              .filter((a) => a.type === 'document')
              .map((att) => (
                <div
                  key={att.id}
                  className="rounded-[var(--ds-radius-inset)] bg-surface border border-hairline px-2.5 py-1.5 flex items-center gap-2 text-xs text-ink"
                >
                  <FileText className="w-4 h-4 text-accent shrink-0" weight="duotone" />
                  <span className="font-medium truncate flex-1">{att.name}</span>
                  {att.sizeBytes && (
                    <span className="type-micro text-ink-muted shrink-0 tabular-nums">
                      {Math.round(att.sizeBytes / 1024)} KB
                    </span>
                  )}
                </div>
              ))}
          </div>
        )}

        {/* User Prompt Text */}
        <p className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words">
          {message.content}
        </p>
      </div>

      {/* Image Modal Lightbox via shared BottomSheet primitive */}
      <BottomSheet
        open={Boolean(selectedImage)}
        onClose={() => setSelectedImage(null)}
        title="Image Attachment Preview"
        desktopVariant="dialog"
        maxWidthClass="md:max-w-2xl"
      >
        <div className="flex items-center justify-center p-2">
          {selectedImage && (
            <img
              src={selectedImage}
              alt="Enlarged attachment preview"
              className="max-w-full max-h-[70vh] rounded-[var(--ds-radius-card)] object-contain border border-hairline"
            />
          )}
        </div>
      </BottomSheet>
    </div>
  );
};
