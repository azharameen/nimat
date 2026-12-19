export type SleepTimerMode = 'off' | '10m' | '20m' | '30m' | 'endOfAyah';

export interface AudioPlaybackState {
  isPlaying: boolean;
  isLoading: boolean;
  activeKey: string | null;
  activeTitle: string;
  url: string | null;
  progress: number;
  duration: number;
  currentTime: number;
  playbackRate: number;
  repeatRemaining: number;
  delayActive: boolean;
  activeWordUrl: string | null;
  sleepMode: SleepTimerMode;
  sleepRemainingSeconds: number | null;
  error: string | null;
}

type AudioListener = (state: AudioPlaybackState) => void;

function isSafeHttpsAudioUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

class QuranAudioManager {
  private el: HTMLAudioElement | null = null;
  private wordEl: HTMLAudioElement | null = null;
  private subscribers = new Set<AudioListener>();
  private finishHandler: (() => void) | null = null;
  private prevHandler: (() => void) | null = null;
  private nextHandler: (() => void) | null = null;
  private delayTimerId: number | null = null;
  private sleepIntervalId: number | null = null;
  private delaySeconds = 0;
  private mediaSessionBound = false;

  private currentState: AudioPlaybackState = {
    isPlaying: false,
    isLoading: false,
    activeKey: null,
    activeTitle: '',
    url: null,
    progress: 0,
    duration: 0,
    currentTime: 0,
    playbackRate: 1,
    repeatRemaining: 0,
    delayActive: false,
    activeWordUrl: null,
    sleepMode: 'off',
    sleepRemainingSeconds: null,
    error: null,
  };

  private clearSleepInterval() {
    if (this.sleepIntervalId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.sleepIntervalId);
      this.sleepIntervalId = null;
    }
  }

  private expireSleepTimer() {
    this.clearSleepInterval();
    this.clearDelayTimer();
    if (this.el && !this.el.paused) {
      this.el.pause();
    }
    this.patch({
      isPlaying: false,
      repeatRemaining: 0,
      sleepMode: 'off',
      sleepRemainingSeconds: null,
    });
  }

  private clearDelayTimer() {
    if (this.delayTimerId !== null) {
      window.clearTimeout(this.delayTimerId);
      this.delayTimerId = null;
    }
    if (this.currentState.delayActive) {
      this.patch({ delayActive: false });
    }
  }

  private scheduleAfterDelay(fn: () => void) {
    this.clearDelayTimer();
    const waitMs = Math.max(0, Math.round(this.delaySeconds * 1000));
    if (waitMs <= 0) {
      fn();
      return;
    }
    this.patch({ delayActive: true, isPlaying: false });
    this.delayTimerId = window.setTimeout(() => {
      this.delayTimerId = null;
      this.patch({ delayActive: false });
      fn();
    }, waitMs);
  }

  private getAudioElement(): HTMLAudioElement {
    if (!this.el) {
      this.el = new Audio();
      this.el.preload = 'auto';

      this.el.onloadstart = () => this.patch({ isLoading: true, error: null });
      this.el.oncanplay = () => this.patch({ isLoading: false });
      this.el.onplay = () => this.patch({ isPlaying: true, isLoading: false, error: null });
      this.el.onpause = () => this.patch({ isPlaying: false });

      this.el.ontimeupdate = () => {
        if (!this.el) return;
        const dur = Number.isFinite(this.el.duration) ? this.el.duration : 0;
        const cur = this.el.currentTime || 0;
        this.patch({
          duration: dur,
          currentTime: cur,
          progress: dur > 0 ? cur / dur : 0,
        });
      };

      this.el.onended = () => {
        if (!this.el) return;
        if (this.currentState.sleepMode === 'endOfAyah') {
          this.clearDelayTimer();
          this.patch({
            isPlaying: false,
            progress: 0,
            currentTime: 0,
            repeatRemaining: 0,
            sleepMode: 'off',
            sleepRemainingSeconds: null,
          });
          return;
        }
        if (this.currentState.repeatRemaining === -1) {
          this.scheduleAfterDelay(() => {
            if (!this.el) return;
            this.el.currentTime = 0;
            void this.el.play().catch((err) => this.handlePlaybackError(err));
          });
          return;
        }
        if (this.currentState.repeatRemaining > 0) {
          this.patch({ repeatRemaining: this.currentState.repeatRemaining - 1 });
          this.scheduleAfterDelay(() => {
            if (!this.el) return;
            this.el.currentTime = 0;
            void this.el.play().catch((err) => this.handlePlaybackError(err));
          });
          return;
        }
        this.patch({ isPlaying: false, progress: 0, currentTime: 0 });
        if (this.finishHandler) {
          const cb = this.finishHandler;
          this.scheduleAfterDelay(cb);
        }
      };

      this.el.onerror = () => {
        this.patch({
          isPlaying: false,
          isLoading: false,
          error: 'Recitation audio requires an internet connection to stream.',
        });
      };
    }
    return this.el;
  }

  private getWordAudioElement(): HTMLAudioElement {
    if (!this.wordEl) {
      this.wordEl = new Audio();
      this.wordEl.preload = 'none';
      this.wordEl.onended = () => this.patch({ activeWordUrl: null });
      this.wordEl.onerror = () => this.patch({ activeWordUrl: null });
      this.wordEl.onpause = () => {
        if (this.wordEl && this.wordEl.ended) {
          this.patch({ activeWordUrl: null });
        }
      };
    }
    return this.wordEl;
  }

  private bindMediaSession(title: string) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title,
        artist: 'Nimat - Live with Islam',
        album: 'Quran Recitation',
      });
      if (!this.mediaSessionBound) {
        navigator.mediaSession.setActionHandler('play', () => {
          if (this.el?.paused && this.currentState.url) {
            void this.el.play().catch((err) => this.handlePlaybackError(err));
          }
        });
        navigator.mediaSession.setActionHandler('pause', () => {
          this.el?.pause();
        });
        navigator.mediaSession.setActionHandler('previoustrack', () => {
          this.prevHandler?.();
        });
        navigator.mediaSession.setActionHandler('nexttrack', () => {
          this.nextHandler?.();
        });
        navigator.mediaSession.setActionHandler('stop', () => {
          this.stop();
        });
        this.mediaSessionBound = true;
      }
    } catch {
      // Unsupported browser MediaSession
    }
  }

  private handlePlaybackError(err: unknown) {
    const isAutoplayBlocked = err instanceof DOMException && err.name === 'NotAllowedError';
    this.patch({
      isPlaying: false,
      isLoading: false,
      error: isAutoplayBlocked
        ? 'Playback blocked by browser audio policy. Tap Play to continue.'
        : 'Unable to start audio playback. Tap again or check connectivity.',
    });
  }

  private patch(next: Partial<AudioPlaybackState>) {
    this.currentState = { ...this.currentState, ...next };
    this.subscribers.forEach((fn) => fn(this.currentState));
  }

  subscribe(fn: AudioListener): () => void {
    this.subscribers.add(fn);
    fn(this.currentState);
    return () => {
      this.subscribers.delete(fn);
    };
  }

  getState(): AudioPlaybackState {
    return this.currentState;
  }

  setTrackHandlers(handlers: { onPrev?: (() => void) | null; onNext?: (() => void) | null }) {
    this.prevHandler = handlers.onPrev ?? null;
    this.nextHandler = handlers.onNext ?? null;
  }

  skipPrevious() {
    this.clearDelayTimer();
    this.prevHandler?.();
  }

  skipNext() {
    this.clearDelayTimer();
    this.nextHandler?.();
  }

  /**
   * Isolated single-word pronunciation channel: smoothly pauses main Surah playback
   * without resetting active Ayah, range loop, or speed settings.
   */
  playWordAudio(url: string) {
    if (!isSafeHttpsAudioUrl(url)) return;
    this.clearDelayTimer();
    if (this.el && !this.el.paused) {
      this.el.pause();
    }
    const wordAudio = this.getWordAudioElement();
    wordAudio.pause();
    wordAudio.src = url;
    wordAudio.currentTime = 0;
    this.patch({ activeWordUrl: url, error: null });
    void wordAudio.play().catch((err) => {
      const isAutoplayBlocked = err instanceof DOMException && err.name === 'NotAllowedError';
      this.patch({
        activeWordUrl: null,
        error: isAutoplayBlocked
          ? 'Browser blocked audio playback. Tap the word again to hear pronunciation.'
          : 'Unable to play word pronunciation right now.',
      });
    });
  }

  play(opts: {
    key: string;
    url: string;
    title: string;
    playbackRate?: number;
    repeatCount?: number;
    delaySeconds?: number;
    onComplete?: () => void;
    onPrev?: () => void;
    onNext?: () => void;
    forceRestart?: boolean;
  }) {
    if (!isSafeHttpsAudioUrl(opts.url)) {
      this.patch({ error: 'Invalid recitation audio source.' });
      return;
    }

    this.clearDelayTimer();
    if (this.wordEl && !this.wordEl.paused) {
      this.wordEl.pause();
      this.patch({ activeWordUrl: null });
    }

    const audio = this.getAudioElement();
    const rate = opts.playbackRate ?? this.currentState.playbackRate;
    const loopsLeft = opts.repeatCount === -1 ? -1 : Math.max(0, (opts.repeatCount ?? 1) - 1);
    this.delaySeconds = Math.max(0, opts.delaySeconds ?? 0);

    this.finishHandler = opts.onComplete ?? null;
    if (opts.onPrev !== undefined) this.prevHandler = opts.onPrev;
    if (opts.onNext !== undefined) this.nextHandler = opts.onNext;

    if (
      !opts.forceRestart &&
      this.currentState.url === opts.url &&
      this.currentState.activeKey === opts.key &&
      !audio.paused
    ) {
      audio.pause();
      return;
    }

    const isSameUrl = this.currentState.url === opts.url;
    if (!isSameUrl) {
      audio.src = opts.url;
    } else if (opts.forceRestart) {
      audio.currentTime = 0;
    }

    audio.playbackRate = rate;
    this.patch({
      activeKey: opts.key,
      activeTitle: opts.title,
      url: opts.url,
      playbackRate: rate,
      repeatRemaining: loopsLeft,
      isLoading: !isSameUrl,
      error: null,
    });

    this.bindMediaSession(opts.title);

    void audio.play().catch((err) => {
      this.handlePlaybackError(err);
    });
  }

  togglePlayPause() {
    this.clearDelayTimer();
    const audio = this.getAudioElement();
    if (!this.currentState.url) return;
    if (audio.paused) {
      void audio.play().catch((err) => this.handlePlaybackError(err));
    } else {
      audio.pause();
    }
  }

  setPlaybackRate(rate: number) {
    const audio = this.getAudioElement();
    audio.playbackRate = rate;
    this.patch({ playbackRate: rate });
  }

  setRepeatMode(repeatCount: number) {
    const loopsLeft = repeatCount === -1 ? -1 : Math.max(0, repeatCount - 1);
    this.patch({ repeatRemaining: loopsLeft });
  }

  setDelaySeconds(seconds: number) {
    this.delaySeconds = Math.max(0, seconds);
  }

  setSleepTimer(mode: SleepTimerMode) {
    this.clearSleepInterval();
    if (mode === 'off') {
      this.patch({ sleepMode: 'off', sleepRemainingSeconds: null });
      return;
    }
    if (mode === 'endOfAyah') {
      this.patch({ sleepMode: 'endOfAyah', sleepRemainingSeconds: null });
      return;
    }
    const minutesMap: Record<'10m' | '20m' | '30m', number> = {
      '10m': 10 * 60,
      '20m': 20 * 60,
      '30m': 30 * 60,
    };
    const totalSeconds = minutesMap[mode];
    this.patch({ sleepMode: mode, sleepRemainingSeconds: totalSeconds });
    if (typeof window !== 'undefined') {
      this.sleepIntervalId = window.setInterval(() => {
        const rem = this.currentState.sleepRemainingSeconds;
        if (rem === null) {
          this.clearSleepInterval();
          return;
        }
        if (rem <= 1) {
          this.expireSleepTimer();
          return;
        }
        this.patch({ sleepRemainingSeconds: rem - 1 });
      }, 1000);
    }
  }

  seek(fraction: number) {
    const audio = this.getAudioElement();
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = Math.max(0, Math.min(1, fraction)) * audio.duration;
    }
  }

  stop() {
    this.clearSleepInterval();
    this.clearDelayTimer();
    if (this.el) {
      this.el.pause();
      this.el.currentTime = 0;
    }
    if (this.wordEl) {
      this.wordEl.pause();
    }
    this.finishHandler = null;
    this.prevHandler = null;
    this.nextHandler = null;
    this.patch({
      isPlaying: false,
      isLoading: false,
      activeKey: null,
      activeTitle: '',
      url: null,
      progress: 0,
      currentTime: 0,
      duration: 0,
      repeatRemaining: 0,
      delayActive: false,
      activeWordUrl: null,
      sleepMode: 'off',
      sleepRemainingSeconds: null,
      error: null,
    });
  }
}

export const audioController = new QuranAudioManager();
