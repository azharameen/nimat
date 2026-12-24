import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CaretDown,
  FileText,
  Microphone,
  MicrophoneSlash,
  Paperclip,
  PaperPlaneRight,
  SlidersHorizontal,
  Sparkle,
  Stop,
  X,
} from '@phosphor-icons/react';
import {
  AlertBanner,
  Button,
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLabel,
  IconButton,
  PromptComposer,
  PromptComposerAttachments,
  PromptComposerTextarea,
  PromptComposerToolbar,
  Tooltip,
} from '../ui';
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
  const madhhabBtnRef = useRef<HTMLButtonElement | null>(null);
  const depthBtnRef = useRef<HTMLButtonElement | null>(null);

  // Auto-resize textarea smoothly between 1 line and bounded max height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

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
              data: rawText.slice(0, 5000),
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
      setShowDepthMenu(false);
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

  const activeMadhhab =
    MADHHAB_CONFIG.find((m) => m.id === contextSettings.madhhab) ?? MADHHAB_CONFIG[0];
  const activeDepth =
    DEPTH_CONFIG.find((d) => d.id === contextSettings.depth) ?? DEPTH_CONFIG[0];

  const banners = (error || quotaBanner || paywallBanner) ? (
    <div className="space-y-2">
      {error && (
        <AlertBanner tone="danger" className="flex items-center justify-between gap-3 animate-fade-in">
          <span className="min-w-0">{error}</span>
          {onRetry && !loading && (
            <Button variant="danger" size="sm" onClick={onRetry} className="shrink-0">
              Retry
            </Button>
          )}
        </AlertBanner>
      )}
      {quotaBanner}
      {paywallBanner}
    </div>
  ) : null;

  return (
    <footer>
      <PromptComposer
        banner={banners}
        footerNote="Educational references only · Verify binding rulings with a qualified local scholar"
      >
        <form onSubmit={handleSubmit}>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif,.txt,.md"
            onChange={handleAttachFiles}
            className="hidden"
          />

          {attachments.length > 0 && (
            <PromptComposerAttachments>
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-[var(--ds-radius-inset)] bg-subtle border border-hairline text-xs text-ink shrink-0"
                >
                  {att.type === 'scripture' && (
                    <BookOpen className="w-3.5 h-3.5 text-accent shrink-0" weight="duotone" aria-hidden="true" />
                  )}
                  {att.type === 'image' && (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="w-5 h-5 rounded-xs object-cover border border-hairline"
                    />
                  )}
                  {att.type === 'document' && (
                    <FileText className="w-3.5 h-3.5 text-accent shrink-0" weight="duotone" aria-hidden="true" />
                  )}
                  <span className="font-medium truncate max-w-[140px]">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveAttachment(att.id)}
                    aria-label={`Remove attachment ${att.name}`}
                    className="w-5 h-5 rounded hover:bg-surface flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </PromptComposerAttachments>
          )}

          <PromptComposerTextarea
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
                ? 'Listening… speak your question'
                : 'Ask about a Quran verse, Hadith, Arabic root, or Islamic ruling…'
            }
          />

          <PromptComposerToolbar
            left={
              <>
                <IconButton
                  onClick={() => fileInputRef.current?.click()}
                  disabled={disabled || loading}
                  aria-label="Attach image or text document"
                  tooltip="Attach image or document"
                  className="min-w-[40px] min-h-[40px] sm:min-w-8 sm:min-h-8"
                >
                  <Paperclip className="w-4 h-4" />
                </IconButton>

                <IconButton
                  onClick={() => setShowScriptureModal(true)}
                  disabled={disabled || loading}
                  aria-label="Attach Quran verse reference"
                  tooltip="Attach Quran verse"
                  className="min-w-[40px] min-h-[40px] sm:min-w-8 sm:min-h-8"
                >
                  <BookOpen className="w-4 h-4" />
                </IconButton>

                <button
                  ref={madhhabBtnRef}
                  type="button"
                  onClick={() => {
                    setShowMadhhabMenu((v) => !v);
                    setShowDepthMenu(false);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={showMadhhabMenu}
                  className={`min-h-[40px] sm:min-h-8 px-2 rounded-[var(--ds-radius-inset)] type-micro font-medium inline-flex items-center gap-1 transition-colors ${
                    contextSettings.madhhab !== 'balanced'
                      ? 'bg-accent/10 text-accent'
                      : 'text-ink-muted hover:text-ink hover:bg-subtle'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-[92px]">{activeMadhhab.shortLabel}</span>
                  <CaretDown className="w-3 h-3 opacity-65 shrink-0" aria-hidden="true" />
                </button>

                <button
                  ref={depthBtnRef}
                  type="button"
                  onClick={() => {
                    setShowDepthMenu((v) => !v);
                    setShowMadhhabMenu(false);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={showDepthMenu}
                  className={`min-h-[40px] sm:min-h-8 px-2 rounded-[var(--ds-radius-inset)] type-micro font-medium inline-flex items-center gap-1 transition-colors ${
                    contextSettings.depth === 'deep'
                      ? 'bg-accent/10 text-accent'
                      : 'text-ink-muted hover:text-ink hover:bg-subtle'
                  }`}
                >
                  {contextSettings.depth === 'deep' && (
                    <Sparkle className="w-3 h-3 text-accent shrink-0" weight="fill" aria-hidden="true" />
                  )}
                  <span className="truncate max-w-[82px]">{activeDepth.shortLabel}</span>
                  <CaretDown className="w-3 h-3 opacity-65 shrink-0" aria-hidden="true" />
                </button>
              </>
            }
            right={
              <>
                {isSpeechSupported && (
                  <IconButton
                    onClick={toggleListening}
                    disabled={disabled || loading}
                    active={isListening}
                    tone={isListening ? 'danger' : 'default'}
                    aria-label={isListening ? 'Stop voice dictation' : 'Start voice dictation'}
                    tooltip={isListening ? 'Stop listening' : 'Dictate with voice'}
                    className={`min-w-[40px] min-h-[40px] sm:min-w-8 sm:min-h-8 ${
                      isListening ? 'bg-danger/15 text-danger animate-pulse' : ''
                    }`}
                  >
                    {isListening ? (
                      <MicrophoneSlash className="w-4 h-4" weight="fill" />
                    ) : (
                      <Microphone className="w-4 h-4" />
                    )}
                  </IconButton>
                )}

                {loading ? (
                  <Tooltip content="Stop generating answer" side="top">
                    <button
                      type="button"
                      onClick={onStop}
                      aria-label="Stop generating response"
                      className="min-w-[40px] min-h-[40px] sm:min-w-8 sm:min-h-8 px-2.5 rounded-[var(--ds-radius-control)] bg-subtle border border-hairline-strong text-ink hover:text-accent inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors active:scale-[0.96]"
                    >
                      <Stop className="w-3.5 h-3.5" weight="fill" aria-hidden="true" />
                      <span className="hidden sm:inline">Stop</span>
                    </button>
                  </Tooltip>
                ) : (
                  <Tooltip content="Send question" shortcut="Enter" side="top">
                    <button
                      type="submit"
                      disabled={disabled || (!input.trim() && attachments.length === 0)}
                      aria-label="Send question to AI Scholar"
                      className="min-w-[40px] min-h-[40px] sm:min-w-8 sm:min-h-8 px-2.5 rounded-[var(--ds-radius-control)] bg-accent text-accent-ink hover:opacity-92 disabled:opacity-40 disabled:pointer-events-none inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all active:scale-[0.96]"
                    >
                      <PaperPlaneRight className="w-3.5 h-3.5" weight="fill" aria-hidden="true" />
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </Tooltip>
                )}
              </>
            }
          />
        </form>
      </PromptComposer>

      {/* Adaptive Fiqh Perspective Menu (Desktop Popover ↔ Mobile BottomSheet) */}
      <DropdownMenu
        open={showMadhhabMenu}
        onClose={() => setShowMadhhabMenu(false)}
        anchorRef={madhhabBtnRef}
        title="Fiqh Perspective"
        subtitle="Frame answers through a balanced or specific scholarly lens"
      >
        <DropdownMenuLabel>School of Jurisprudence</DropdownMenuLabel>
        {MADHHAB_CONFIG.map((m) => (
          <DropdownMenuItem
            key={m.id}
            selectable
            selected={contextSettings.madhhab === m.id}
            description={m.description}
            onClick={() => handleMadhhabSelect(m.id)}
          >
            {m.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenu>

      {/* Adaptive Response Depth Menu (Desktop Popover ↔ Mobile BottomSheet) */}
      <DropdownMenu
        open={showDepthMenu}
        onClose={() => setShowDepthMenu(false)}
        anchorRef={depthBtnRef}
        title="Response Depth"
        subtitle="Choose concise everyday guidance or deep study"
      >
        <DropdownMenuLabel>Study Detail</DropdownMenuLabel>
        {DEPTH_CONFIG.map((d) => (
          <DropdownMenuItem
            key={d.id}
            selectable
            selected={contextSettings.depth === d.id}
            description={d.description}
            trailing={
              d.id === 'deep' && !deepStudyEntitled ? (
                <span className="type-micro font-semibold text-accent">Plus</span>
              ) : undefined
            }
            onClick={() => handleDepthSelect(d.id)}
          >
            {d.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenu>

      <ScholarScripturePickerModal
        open={showScriptureModal}
        onClose={() => setShowScriptureModal(false)}
        onAttach={handleAddScripture}
      />
    </footer>
  );
};
