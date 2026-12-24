import React, { useState } from 'react';
import { BookOpen, FileText, Image as ImageIcon } from '@phosphor-icons/react';
import type { ScholarMessage } from '../../types/navigation';
import {
  BottomSheet,
  ChatBubble,
  ChatMessage,
  CopyButton,
  MetaLine,
} from '../ui';
import { DEPTH_CONFIG, MADHHAB_CONFIG } from './types';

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
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const madhhabLabel = message.contextSettings?.madhhab
    ? MADHHAB_CONFIG.find((m) => m.id === message.contextSettings?.madhhab)?.shortLabel
    : null;

  const depthLabel = message.contextSettings?.depth
    ? DEPTH_CONFIG.find((d) => d.id === message.contextSettings?.depth)?.shortLabel
    : null;

  const metaItems = [
    message.contextLabel || null,
    madhhabLabel && message.contextSettings?.madhhab !== 'balanced' ? madhhabLabel : null,
    depthLabel && message.contextSettings?.depth === 'deep' ? depthLabel : null,
  ].filter(Boolean);

  return (
    <ChatMessage role="user" align="end" className="w-full group">
      <ChatBubble variant="user" className="space-y-2">
        {/* Attached Scripture References */}
        {message.attachments?.some((a) => a.type === 'scripture') && (
          <div className="space-y-1.5">
            {message.attachments
              .filter((a) => a.type === 'scripture')
              .map((att) => (
                <div
                  key={att.id}
                  className="rounded-[var(--ds-radius-inset)] bg-surface border border-hairline px-2.5 py-2 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 font-medium text-accent">
                    <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                      <BookOpen className="w-3.5 h-3.5 shrink-0" weight="duotone" aria-hidden="true" />
                      <span className="truncate">{att.name}</span>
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
                        className="type-micro text-accent underline hover:opacity-85 shrink-0"
                      >
                        Open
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
          <div className="flex flex-wrap gap-2">
            {message.attachments
              .filter((a) => a.type === 'image')
              .map((att) => {
                const src =
                  att.previewUrl || `data:${att.mimeType || 'image/jpeg'};base64,${att.data}`;
                return (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => setSelectedImage(src)}
                    className="group/img relative rounded-[var(--ds-radius-inset)] overflow-hidden border border-hairline hover:border-accent transition-colors"
                  >
                    <img
                      src={src}
                      alt={att.name}
                      className="w-20 h-20 sm:w-24 sm:h-24 object-cover"
                    />
                    <span className="absolute inset-0 bg-ink/25 opacity-0 group-hover/img:opacity-100 flex items-center justify-center transition-opacity">
                      <ImageIcon className="w-5 h-5 text-canvas" weight="bold" aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
          </div>
        )}

        {/* Attached Text Documents */}
        {message.attachments?.some((a) => a.type === 'document') && (
          <div className="space-y-1.5">
            {message.attachments
              .filter((a) => a.type === 'document')
              .map((att) => (
                <div
                  key={att.id}
                  className="rounded-[var(--ds-radius-inset)] bg-surface border border-hairline px-2.5 py-1.5 flex items-center gap-2 text-xs text-ink"
                >
                  <FileText className="w-3.5 h-3.5 text-accent shrink-0" weight="duotone" aria-hidden="true" />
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

        <p className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words">
          {message.content}
        </p>
      </ChatBubble>

      <div className="mt-1 flex items-center justify-end gap-2 px-1">
        {metaItems.length > 0 && <MetaLine items={metaItems} size="micro" />}
        <CopyButton
          value={message.content}
          size="xs"
          tooltip="Copy your question"
          onCopied={onCopySuccess}
          className="opacity-70 group-hover:opacity-100 focus:opacity-100 transition-opacity"
        />
      </div>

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
    </ChatMessage>
  );
};
