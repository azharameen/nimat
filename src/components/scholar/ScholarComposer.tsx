import React, { useCallback, useRef, useState } from 'react';
import {
  BookOpen,
  FileText,
  Microphone,
  MicrophoneSlash,
  Paperclip,
  PaperPlaneRight,
  Sparkle,
  Stop,
  X,
} from '@phosphor-icons/react';
import { Button, Tooltip } from '../ui';
import {
  DEPTH_CONFIG,
  MADHHAB_CONFIG,
  type MadhhabOption,
  type ResponseDepth,
  type ScholarAttachment,
  type ScholarContextSettings,
} from './types';
import { ScholarScripturePickerModal } from './ScholarScripturePickerModal';
import { useSpeechToText } from './useSpeechToText';

export interface ScholarComposerProps {
  input: string;
  onInputChange: (val: string) => void;
  onSend: (
    text: string,
    attachments: ScholarAttachment[],
    contextSettings: ScholarContextSettings,
  ) => void;
  loading: boolean;
  onStop: () => void;
  disabled?: boolean;
  deepStudyEntitled?: boolean;
  onOpenMembershipModal?: () => void;
  error?: string | null;
  onRetry?: (() => void) | null;
  quotaBanner?: React.ReactNode;
  paywallBanner?: React.ReactNode;
}

export const ScholarComposer: React.FC<ScholarComposerProps> = ({
  input,
  onInputChange,
  onSend,
  loading,
  onStop,
  disabled = false,
  deepStudyEntitled = false,
  onOpenMembershipModal,
  error,
  onRetry,
  quotaBanner,
  paywallBanner,
}) => {
  const [attachments, setAttachments] = useState<ScholarAttachment[]>([]);
  const [contextSettings, setContextSettings] = useState<ScholarContextSettings>({
    madhhab: 'balanced',
    depth: 'standard',
  });
  const [showScriptureModal, setShowScriptureModal] = useState(false);
  const [showMadhhabMenu, setShowMadhhabMenu] = useState(false);
  const [showDepthMenu, setShowDepthMenu] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Live Speech to Text integration
  const handleFinalSpeechTranscript = useCallback(
    (chunk: string) => {
      onInputChange(input ? `${input.trim()} ${chunk}` : chunk);
    },
    [input, onInputChange],
  );

  const { isListening, isSupported: isSpeechSupported, toggleListening } =
    useSpeechToText({
      onFinalTranscript: handleFinalSpeechTranscript,
    });

  const handleAttachFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const id = `att_file_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const isImage = file.type.startsWith('image/');
      const isText =
        file.type === 'text/plain' ||
        file.name.endsWith('.txt') ||
        file.name.endsWith('.md');

      if (isImage) {
        const reader = new FileReader();
        reader.onload = () => {
          const resultStr = typeof reader.result === 'string' ? reader.result : '';
          const base64Data = resultStr.split(',')[1] || '';
          setAttachments((prev) => [
            ...prev,
            {
              id,
              type: 'image',
              name: file.name,
              mimeType: file.type || 'image/jpeg',
              data: base64Data,
              previewUrl: resultStr,
              sizeBytes: file.size,
            },
          ]);
        };
        reader.readAsDataURL(file);
      } else if (isText) {
        const reader = new FileReader();
        reader.onload = () => {
          const rawText = typeof reader.result === 'string' ? reader.result : '';
          setAttachments((prev) => [
            ...prev,
            {
              id,
              type: 'document',
              name: file.name,
              mimeType: file.type || 'text/plain',
              data: rawText.slice(0, 5000), // Bounded slice
              sizeBytes: file.size,
            },
          ]);
        };
        reader.readAsText(file);
      }
    });

    e.target.value = '';
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleAddScripture = (att: ScholarAttachment) => {
    setAttachments((prev) => [...prev, att]);
  };

  const handleMadhhabSelect = (option: MadhhabOption) => {
    setContextSettings((prev) => ({ ...prev, madhhab: option }));
    setShowMadhhabMenu(false);
  };

  const handleDepthSelect = (option: ResponseDepth) => {
    if (option === 'deep' && !deepStudyEntitled) {
      onOpenMembershipModal?.();
      return;
    }
    setContextSettings((prev) => ({ ...prev, depth: option }));
    setShowDepthMenu(false);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if ((!trimmed && attachments.length === 0) || loading || disabled) return;

    onSend(trimmed, attachments, contextSettings);
    setAttachments([]);
  };

  const activeMadhhab = MADHHAB_CONFIG.find((m) => m.id === contextSettings.madhhab) ?? MADHHAB_CONFIG[0];
  const activeDepth = DEPTH_CONFIG.find((d) => d.id === contextSettings.depth) ?? DEPTH_CONFIG[0];

  return (
    <footer className="shrink-0 border-t border-hairline bg-canvas/95 backdrop-blur-md pb-safe">
      <div className="max-w-3xl mx-auto pt-2.5 pb-2 sm:py-3 space-y-2">
        {/* Error Banner with Retry */}
        {error && (
          <div className="rounded-[var(--ds-radius-control)] border border-danger/30 bg-danger/10 px-3.5 py-2 text-xs text-danger flex items-center justify-between gap-3 animate-fade-in">
            <span className="min-w-0">{error}</span>
            {onRetry && !loading && (
              <Button variant="danger" size="sm" onClick={onRetry} className="shrink-0">
                Retry
              </Button>
            )}
          </div>
        )}

        {/* Soft Quota / Limit Notice */}
        {quotaBanner}

        {/* Paywall / Auth Required Card */}
        {paywallBanner}

        {/* Pending Attachments Tray */}
        {attachments.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto py-1 px-0.5 no-scrollbar">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--ds-radius-control)] bg-surface border border-accent/40 text-xs text-ink shadow-xs shrink-0"
              >
                {att.type === 'scripture' && (
                  <BookOpen className="w-3.5 h-3.5 text-accent shrink-0" weight="duotone" />
                )}
                {att.type === 'image' && (
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    className="w-5 h-5 rounded-xs object-cover border border-hairline"
                  />
                )}
                {att.type === 'document' && (
                  <FileText className="w-3.5 h-3.5 text-accent shrink-0" weight="duotone" />
                )}
                <span className="font-medium truncate max-w-[150px]">{att.name}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveAttachment(att.id)}
                  aria-label={`Remove attachment ${att.name}`}
                  className="w-4 h-4 rounded-full hover:bg-subtle flex items-center justify-center text-ink-muted hover:text-ink transition-colors ml-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Context Strip & Options */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Madhhab Selector Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowMadhhabMenu((v) => !v);
                  setShowDepthMenu(false);
                }}
                className={`min-h-[30px] px-2 py-0.5 rounded-[var(--ds-radius-control)] border text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                  contextSettings.madhhab !== 'balanced'
                    ? 'bg-accent/15 border-accent text-accent'
                    : 'bg-surface border-hairline text-ink-muted hover:text-ink'
                }`}
              >
                <span>Fiqh: {activeMadhhab.shortLabel}</span>
                <span className="type-micro opacity-60">▾</span>
              </button>

              {showMadhhabMenu && (
                <div className="absolute bottom-full left-0 mb-1.5 z-[var(--ds-z-popover)] w-64 rounded-[var(--ds-radius-control)] bg-surface border border-hairline shadow-lg divide-y divide-hairline overflow-hidden p-1">
                  <p className="px-2.5 py-1 type-micro font-semibold uppercase tracking-wider text-ink-muted">
                    Fiqh Perspective
                  </p>
                  {MADHHAB_CONFIG.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleMadhhabSelect(m.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-[var(--ds-radius-inset)] text-xs flex flex-col transition-colors ${
                        contextSettings.madhhab === m.id
                          ? 'bg-accent/10 text-accent font-semibold'
                          : 'text-ink hover:bg-subtle'
                      }`}
                    >
                      <span>{m.label}</span>
                      <span className="type-micro text-ink-muted font-normal mt-0.5 leading-snug">
                        {m.description}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Depth Selector Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowDepthMenu((v) => !v);
                  setShowMadhhabMenu(false);
                }}
                className={`min-h-[30px] px-2 py-0.5 rounded-[var(--ds-radius-control)] border text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                  contextSettings.depth === 'deep'
                    ? 'bg-accent/15 border-accent text-accent font-semibold'
                    : 'bg-surface border-hairline text-ink-muted hover:text-ink'
                }`}
              >
                {contextSettings.depth === 'deep' && (
                  <Sparkle className="w-3 h-3 text-accent" weight="fill" />
                )}
                <span>Depth: {activeDepth.shortLabel}</span>
                <span className="type-micro opacity-60">▾</span>
              </button>

              {showDepthMenu && (
                <div className="absolute bottom-full left-0 mb-1.5 z-[var(--ds-z-popover)] w-64 rounded-[var(--ds-radius-control)] bg-surface border border-hairline shadow-lg divide-y divide-hairline overflow-hidden p-1">
                  <p className="px-2.5 py-1 type-micro font-semibold uppercase tracking-wider text-ink-muted">
                    Response Depth
                  </p>
                  {DEPTH_CONFIG.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => handleDepthSelect(d.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-[var(--ds-radius-inset)] text-xs flex flex-col transition-colors ${
                        contextSettings.depth === d.id
                          ? 'bg-accent/10 text-accent font-semibold'
                          : 'text-ink hover:bg-subtle'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>{d.label}</span>
                        {d.id === 'deep' && !deepStudyEntitled && (
                          <span className="type-micro font-semibold text-accent">Plus</span>
                        )}
                      </div>
                      <span className="type-micro text-ink-muted font-normal mt-0.5 leading-snug">
                        {d.description}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Scripture Reference Button */}
            <button
              type="button"
              onClick={() => setShowScriptureModal(true)}
              className="min-h-[30px] px-2 py-0.5 rounded-[var(--ds-radius-control)] bg-surface border border-hairline hover:border-accent text-ink-muted hover:text-accent text-xs font-medium inline-flex items-center gap-1 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-accent" weight="duotone" />
              <span>+ Scripture Verse</span>
            </button>
          </div>

          <span className="hidden sm:inline type-micro text-ink-muted">
            Shift + Enter for newline
          </span>
        </div>

        {/* Input Form Box */}
        <form
          onSubmit={handleSubmit}
          className="rounded-[var(--ds-radius-card)] bg-surface border border-hairline-strong focus-within:border-accent/60 p-1.5 sm:p-2 flex items-end gap-1.5 transition-colors shadow-xs"
        >
          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif,.txt,.md"
            onChange={handleAttachFiles}
            className="hidden"
          />

          {/* Attachment Paperclip Button */}
          <Tooltip content="Attach image or text document" side="top">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || loading}
              aria-label="Attach image or text file"
              className="min-h-[44px] min-w-[40px] px-2 flex items-center justify-center rounded-[var(--ds-radius-control)] text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0 disabled:opacity-45"
            >
              <Paperclip className="w-4 h-4" />
            </button>
          </Tooltip>

          {/* Auto-Resizing Textarea */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            disabled={disabled}
            aria-label="Ask AI Scholar a question"
            placeholder={
              isListening
                ? 'Listening to your voice… speak your question'
                : 'Ask about a Quran verse, Hadith, Arabic root, or Islamic ruling…'
            }
            className="flex-1 min-w-0 resize-none bg-transparent px-2.5 py-2 text-sm text-ink placeholder:text-ink-muted/75 focus:outline-none min-h-[44px] max-h-36 leading-relaxed"
          />

          {/* Live Voice Dictation Button (Web Speech API) */}
          {isSpeechSupported && (
            <Tooltip
              content={isListening ? 'Stop listening' : 'Dictate with voice (Speech to Text)'}
              side="top"
            >
              <button
                type="button"
                onClick={toggleListening}
                disabled={disabled || loading}
                aria-label={isListening ? 'Stop voice dictation' : 'Start voice dictation'}
                className={`min-h-[44px] min-w-[40px] px-2 flex items-center justify-center rounded-[var(--ds-radius-control)] transition-all shrink-0 ${
                  isListening
                    ? 'bg-danger/20 text-danger animate-pulse border border-danger/40'
                    : 'text-ink-muted hover:text-ink hover:bg-subtle'
                }`}
              >
                {isListening ? (
                  <MicrophoneSlash className="w-4 h-4 text-danger" weight="fill" />
                ) : (
                  <Microphone className="w-4 h-4" />
                )}
              </button>
            </Tooltip>
          )}

          {/* Send / Stop Generating Button */}
          {loading ? (
            <Tooltip content="Stop generating answer" side="top">
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={onStop}
                aria-label="Stop generating response"
                className="px-3 shrink-0 border-accent/40 text-accent font-semibold"
              >
                <Stop className="w-4 h-4" weight="fill" />
                <span className="hidden sm:inline">Stop</span>
              </Button>
            </Tooltip>
          ) : (
            <Tooltip content="Send question" shortcut="Enter" side="top">
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={disabled || (!input.trim() && attachments.length === 0)}
                aria-label="Send question to AI Scholar"
                className="px-3.5 sm:px-4 shrink-0"
              >
                <PaperPlaneRight className="w-4 h-4" weight="fill" />
                <span className="hidden sm:inline">Ask</span>
              </Button>
            </Tooltip>
          )}
        </form>
      </div>

      {/* Scripture Reference Picker Modal */}
      <ScholarScripturePickerModal
        open={showScriptureModal}
        onClose={() => setShowScriptureModal(false)}
        onAttach={handleAddScripture}
      />
    </footer>
  );
};
