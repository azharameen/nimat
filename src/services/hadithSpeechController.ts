import { audioController } from './audioController';
import type { HadithItem } from '../types/app';

export type HadithSpeechLanguageMode = 'english' | 'both' | 'arabic';
export type HadithSpeechSpeed = 0.75 | 1 | 1.25;

export interface HadithSpeechState {
  supported: boolean;
  activeHadithId: string | null;
  activeTitle: string;
  activeSubtitle: string;
  isPlaying: boolean;
  isPaused: boolean;
  currentSegment: 'arabic' | 'english' | null;
  mode: HadithSpeechLanguageMode;
  rate: HadithSpeechSpeed;
  autoAdvance: boolean;
  hasArabicVoice: boolean;
  hasEnglishVoice: boolean;
  notice: string | null;
}

interface SpeechChunk {
  segment: 'arabic' | 'english';
  lang: string;
  text: string;
}

type SpeechListener = (state: HadithSpeechState) => void;

function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function splitSpeechChunks(rawText: string, maxLen = 190): string[] {
  const normalized = rawText.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];

  // Split first by natural sentence / Arabic clause breaks
  const rawSegments = normalized
    .split(/(?<=[.!?؟؛،:])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = '';

  const pushWordWrapped = (segment: string) => {
    const words = segment.split(/\s+/);
    let line = '';
    for (const word of words) {
      if (!line) {
        line = word;
      } else if (line.length + 1 + word.length <= maxLen) {
        line = `${line} ${word}`;
      } else {
        chunks.push(line);
        line = word;
      }
    }
    if (line) chunks.push(line);
  };

  for (const seg of rawSegments) {
    if (seg.length > maxLen) {
      if (buffer) {
        chunks.push(buffer);
        buffer = '';
      }
      pushWordWrapped(seg);
    } else if (!buffer) {
      buffer = seg;
    } else if (buffer.length + 1 + seg.length <= maxLen) {
      buffer = `${buffer} ${seg}`;
    } else {
      chunks.push(buffer);
      buffer = seg;
    }
  }

  if (buffer) chunks.push(buffer);
  return chunks;
}

function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  prefix: 'ar' | 'en',
): SpeechSynthesisVoice | null {
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (matching.length === 0) return null;

  if (prefix === 'ar') {
    return (
      matching.find((v) => v.lang.toLowerCase() === 'ar-sa') ??
      matching.find((v) => v.localService) ??
      matching[0]
    );
  }

  return (
    matching.find((v) => v.default) ??
    matching.find((v) => v.lang.toLowerCase() === 'en-us' && v.localService) ??
    matching.find((v) => v.lang.toLowerCase().startsWith('en-')) ??
    matching[0]
  );
}

class HadithSpeechManager {
  private subscribers = new Set<SpeechListener>();
  private sessionId = 0;
  private queue: SpeechChunk[] = [];
  private queueIndex = 0;
  private activeHadith: HadithItem | null = null;
  private onPrevHandler: (() => void) | null = null;
  private onNextHandler: (() => void) | null = null;
  private voicesBound = false;
  private quranAudioUnsub: (() => void) | null = null;

  private currentState: HadithSpeechState = {
    supported: isSpeechSynthesisSupported(),
    activeHadithId: null,
    activeTitle: '',
    activeSubtitle: '',
    isPlaying: false,
    isPaused: false,
    currentSegment: null,
    mode: 'english',
    rate: 1,
    autoAdvance: true,
    hasArabicVoice: false,
    hasEnglishVoice: true,
    notice: null,
  };

  private ensureListeners() {
    if (!isSpeechSynthesisSupported()) return;

    if (!this.voicesBound) {
      this.refreshVoices();
      try {
        window.speechSynthesis.addEventListener('voiceschanged', this.refreshVoices);
        this.voicesBound = true;
      } catch {
        // Older browsers expose onvoiceschanged instead
        window.speechSynthesis.onvoiceschanged = this.refreshVoices;
        this.voicesBound = true;
      }
    }

    if (!this.quranAudioUnsub) {
      this.quranAudioUnsub = audioController.subscribe((audioState) => {
        if (
          (audioState.isPlaying || Boolean(audioState.activeWordUrl)) &&
          this.currentState.activeHadithId !== null
        ) {
          this.stop();
        }
      });
    }
  }

  private refreshVoices = () => {
    if (!isSpeechSynthesisSupported()) return;
    try {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length === 0) return;
      const hasAr = Boolean(pickBestVoice(voices, 'ar'));
      const hasEn = Boolean(pickBestVoice(voices, 'en'));
      this.patch({
        hasArabicVoice: hasAr,
        hasEnglishVoice: hasEn,
      });
    } catch {
      // Ignore voice enumeration failures
    }
  };

  private patch(next: Partial<HadithSpeechState>) {
    this.currentState = { ...this.currentState, ...next };
    this.subscribers.forEach((fn) => fn(this.currentState));
  }

  subscribe(fn: SpeechListener): () => void {
    this.ensureListeners();
    this.subscribers.add(fn);
    fn(this.currentState);
    return () => {
      this.subscribers.delete(fn);
    };
  }

  getState(): HadithSpeechState {
    return this.currentState;
  }

  setTrackHandlers(handlers: { onPrev?: (() => void) | null; onNext?: (() => void) | null }) {
    this.onPrevHandler = handlers.onPrev ?? null;
    this.onNextHandler = handlers.onNext ?? null;
  }

  skipPrevious() {
    this.onPrevHandler?.();
  }

  skipNext() {
    this.onNextHandler?.();
  }

  private buildQueue(hadith: HadithItem, mode: HadithSpeechLanguageMode): {
    chunks: SpeechChunk[];
    notice: string | null;
  } {
    const chunks: SpeechChunk[] = [];
    let notice: string | null = null;

    const arabicText = hadith.arabic?.trim() || '';
    const narratorPrefix = hadith.narrator?.trim()
      ? `Narrated by ${hadith.narrator.trim()}. `
      : '';
    const englishFull = `${narratorPrefix}${hadith.english.trim()}`.trim();

    if (mode === 'arabic') {
      if (arabicText) {
        for (const text of splitSpeechChunks(arabicText, 160)) {
          chunks.push({ segment: 'arabic', lang: 'ar-SA', text });
        }
      } else {
        notice = 'Arabic text unavailable for this narration; reading English instead.';
        for (const text of splitSpeechChunks(englishFull, 200)) {
          chunks.push({ segment: 'english', lang: 'en-US', text });
        }
      }
      return { chunks, notice };
    }

    if (mode === 'both') {
      const voices = isSpeechSynthesisSupported() ? window.speechSynthesis.getVoices() : [];
      const arabicAvailable = voices.length === 0 || Boolean(pickBestVoice(voices, 'ar'));
      if (arabicText && arabicAvailable) {
        for (const text of splitSpeechChunks(arabicText, 160)) {
          chunks.push({ segment: 'arabic', lang: 'ar-SA', text });
        }
      } else if (arabicText && !arabicAvailable) {
        notice = 'No Arabic voice installed on this device; reading English narration.';
      }
      for (const text of splitSpeechChunks(englishFull, 200)) {
        chunks.push({ segment: 'english', lang: 'en-US', text });
      }
      return { chunks, notice };
    }

    for (const text of splitSpeechChunks(englishFull, 200)) {
      chunks.push({ segment: 'english', lang: 'en-US', text });
    }
    return { chunks, notice };
  }

  private speakNextChunk(expectedSession: number) {
    if (expectedSession !== this.sessionId || !isSpeechSynthesisSupported()) return;

    if (this.queueIndex >= this.queue.length) {
      if (this.currentState.autoAdvance && this.onNextHandler) {
        this.onNextHandler();
        return;
      }
      this.patch({
        isPlaying: false,
        isPaused: false,
        currentSegment: null,
      });
      return;
    }

    const chunk = this.queue[this.queueIndex];
    const utterance = new SpeechSynthesisUtterance(chunk.text);
    utterance.lang = chunk.lang;
    utterance.rate = this.currentState.rate;
    utterance.pitch = 1;

    try {
      const voices = window.speechSynthesis.getVoices();
      const voice = pickBestVoice(voices, chunk.segment === 'arabic' ? 'ar' : 'en');
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      }
    } catch {
      // Fall back to default browser voice for utterance.lang
    }

    this.patch({
      isPlaying: true,
      isPaused: false,
      currentSegment: chunk.segment,
    });

    utterance.onend = () => {
      if (expectedSession !== this.sessionId) return;
      this.queueIndex += 1;
      this.speakNextChunk(expectedSession);
    };

    utterance.onerror = (event) => {
      if (expectedSession !== this.sessionId) return;
      const errCode = event.error;
      if (errCode === 'canceled' || errCode === 'interrupted') {
        return;
      }

      if (
        chunk.segment === 'arabic' &&
        (errCode === 'language-unavailable' || errCode === 'voice-unavailable')
      ) {
        const nextEnglishIdx = this.queue.findIndex(
          (item, i) => i > this.queueIndex && item.segment === 'english',
        );
        if (nextEnglishIdx !== -1) {
          this.queueIndex = nextEnglishIdx;
          this.patch({
            notice: 'Arabic voice unavailable on this device — reading English narration.',
          });
          this.speakNextChunk(expectedSession);
          return;
        }
        this.patch({
          isPlaying: false,
          isPaused: false,
          currentSegment: null,
          notice: 'No Arabic speech voice is installed on this browser/device.',
        });
        return;
      }

      if (errCode === 'not-allowed') {
        this.patch({
          isPlaying: false,
          isPaused: false,
          currentSegment: null,
          notice: 'Browser blocked audio playback. Tap Play to listen.',
        });
        return;
      }

      this.patch({
        isPlaying: false,
        isPaused: false,
        currentSegment: null,
        notice: 'Unable to speak this narration on the current browser.',
      });
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      this.patch({
        isPlaying: false,
        isPaused: false,
        currentSegment: null,
        notice: 'Device speech playback failed to start.',
      });
    }
  }

  playHadith(
    hadith: HadithItem,
    opts?: {
      onPrev?: (() => void) | null;
      onNext?: (() => void) | null;
    },
  ) {
    this.ensureListeners();
    if (!isSpeechSynthesisSupported()) {
      this.patch({
        supported: false,
        notice: 'Spoken read-aloud is unsupported in this browser.',
      });
      return;
    }

    if (opts?.onPrev !== undefined) this.onPrevHandler = opts.onPrev;
    if (opts?.onNext !== undefined) this.onNextHandler = opts.onNext;

    // Toggle pause/resume when clicking the currently active hadith
    if (this.currentState.activeHadithId === hadith.id && (this.currentState.isPlaying || this.currentState.isPaused)) {
      this.togglePlayPause();
      return;
    }

    // Stop Quran audio cleanly before narrating Hadith
    audioController.stop();

    this.sessionId += 1;
    const mySession = this.sessionId;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors
    }

    this.activeHadith = hadith;
    const { chunks, notice } = this.buildQueue(hadith, this.currentState.mode);
    if (chunks.length === 0) {
      this.patch({
        activeHadithId: hadith.id,
        activeTitle: `${hadith.bookName} · #${hadith.hadithNumber}`,
        activeSubtitle: hadith.sectionTitle,
        isPlaying: false,
        isPaused: false,
        currentSegment: null,
        notice: 'No readable text available for this narration.',
      });
      return;
    }

    this.queue = chunks;
    this.queueIndex = 0;

    this.patch({
      supported: true,
      activeHadithId: hadith.id,
      activeTitle: `${hadith.bookName} · #${hadith.hadithNumber}`,
      activeSubtitle: hadith.narrator ? `Narrated by ${hadith.narrator}` : hadith.sectionTitle,
      isPlaying: true,
      isPaused: false,
      currentSegment: chunks[0].segment,
      notice,
    });

    this.speakNextChunk(mySession);
  }

  speakPhrase(opts: {
    id: string;
    title: string;
    subtitle?: string;
    arabic?: string;
    english?: string;
  }) {
    const synthetic: HadithItem = {
      id: opts.id,
      bookId: 'dua',
      bookName: opts.title,
      sectionNumber: 1,
      sectionTitle: opts.subtitle || 'Supplication',
      hadithNumber: '',
      arabic: opts.arabic || '',
      english: opts.english || opts.title,
      grade: 'Authentic',
    };
    const prevAutoAdvance = this.currentState.autoAdvance;
    const prevMode = this.currentState.mode;
    this.currentState = {
      ...this.currentState,
      autoAdvance: false,
      mode: opts.arabic ? 'both' : 'english',
    };
    this.playHadith(synthetic, { onPrev: null, onNext: null });
    this.currentState = {
      ...this.currentState,
      autoAdvance: prevAutoAdvance,
      mode: prevMode,
    };
  }

  togglePlayPause() {
    if (!isSpeechSynthesisSupported() || !this.activeHadith) return;

    if (this.currentState.isPlaying && !this.currentState.isPaused) {
      try {
        window.speechSynthesis.pause();
        this.patch({ isPlaying: false, isPaused: true });
      } catch {
        this.stop();
      }
      return;
    }

    if (this.currentState.isPaused) {
      try {
        window.speechSynthesis.resume();
        this.patch({ isPlaying: true, isPaused: false });
      } catch {
        this.restartCurrent();
      }
      return;
    }

    // Finished or stopped while card remains docked: replay active hadith
    this.restartCurrent();
  }

  private restartCurrent() {
    if (!this.activeHadith) return;
    const target = this.activeHadith;
    this.currentState = { ...this.currentState, isPlaying: false, isPaused: false };
    this.playHadith(target);
  }

  setMode(mode: HadithSpeechLanguageMode) {
    if (this.currentState.mode === mode) return;
    this.patch({ mode });
    if (this.activeHadith && (this.currentState.isPlaying || this.currentState.isPaused)) {
      this.restartCurrent();
    }
  }

  setRate(rate: HadithSpeechSpeed) {
    if (this.currentState.rate === rate) return;
    this.patch({ rate });
    if (this.activeHadith && this.currentState.isPlaying) {
      // Restart current chunk cleanly so rate change applies immediately
      const target = this.activeHadith;
      const resumeIndex = this.queueIndex;
      this.sessionId += 1;
      const mySession = this.sessionId;
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
      const { chunks, notice } = this.buildQueue(target, this.currentState.mode);
      this.queue = chunks;
      this.queueIndex = Math.min(resumeIndex, Math.max(0, chunks.length - 1));
      this.patch({ notice });
      this.speakNextChunk(mySession);
    }
  }

  setAutoAdvance(autoAdvance: boolean) {
    this.patch({ autoAdvance });
  }

  stop() {
    this.sessionId += 1;
    this.queue = [];
    this.queueIndex = 0;
    this.activeHadith = null;
    this.onPrevHandler = null;
    this.onNextHandler = null;
    if (isSpeechSynthesisSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cleanup failures
      }
    }
    this.patch({
      activeHadithId: null,
      activeTitle: '',
      activeSubtitle: '',
      isPlaying: false,
      isPaused: false,
      currentSegment: null,
      notice: null,
    });
  }
}

export const hadithSpeechController = new HadithSpeechManager();
