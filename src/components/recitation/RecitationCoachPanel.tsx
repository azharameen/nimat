import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  CheckCircle,
  ClosedCaptioning,
  Lock,
  Microphone,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkle,
  SpeakerHigh,
  SpeakerSlash,
  Stop,
  WarningCircle,
} from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { useEntitlements } from '../../hooks/useEntitlements';
import {
  AiApiError,
  MAX_RECORDING_SECONDS,
  RECITATION_LANGUAGE_OPTIONS,
  RECITATION_PACE_OPTIONS,
  RECITATION_VOICE_OPTIONS,
  analyzeRecitationAudio,
  appendRecitationHistory,
  blobToBase64,
  formatDurationSeconds,
  isMicrophoneSupported,
  pickSupportedAudioMimeType,
  startLiveArabicCaptions,
  synthesizeRecitationVoice,
} from '../../services/recitationService';
import type {
  RecitationFeedbackLanguage,
  RecitationFeedbackResult,
  RecitationHistoryEntry,
  RecitationPace,
  RecitationPracticeTarget,
  RecitationVoiceName,
} from '../../types/app';
import { AlertBanner, Button, Select } from '../ui';
import { SignInBenefitsCard } from './SignInBenefitsCard';

interface RecitationCoachPanelProps {
  target: RecitationPracticeTarget;
  compact?: boolean;
  onHistoryUpdated?: (entries: RecitationHistoryEntry[]) => void;
}

const WAVEFORM_BARS = 16;

function createIdleWaveform(): number[] {
  return Array.from({ length: WAVEFORM_BARS }, () => 0.14);
}

export const RecitationCoachPanel: React.FC<RecitationCoachPanelProps> = ({
  target,
  compact = false,
  onHistoryUpdated,
}) => {
  const {
    state,
    signIn,
    syncServerAiUsage,
    updatePreferences,
    recordRecitationUsage,
    recordRecitationVoiceUsage,
    logRecitationMistakes,
    openMembershipModal,
    showToast,
  } = useApp();
  const { catalog, membership, isSignedIn, recitation, voice, personas, bilingual } =
    useEntitlements();

  const {
    recitationVoiceEnabled,
    recitationCaptionsEnabled,
    recitationVoiceName,
    recitationFeedbackLanguage,
    recitationPace: storedRecitationPace,
  } = state.preferences;

  const recitationPace: RecitationPace = storedRecitationPace || 'tadwir';
  const voiceAllowedNow = voice.enabled && voice.canUse;
  const effectiveVoiceOn = voiceAllowedNow && recitationVoiceEnabled;
  const effectiveVoiceName: RecitationVoiceName = personas.canUse ? recitationVoiceName : 'Kore';
  const effectiveFeedbackLanguage: RecitationFeedbackLanguage = bilingual.canUse
    ? recitationFeedbackLanguage
    : 'english';

  const [phase, setPhase] = useState<'idle' | 'recording' | 'analyzing' | 'result' | 'error'>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [waveform, setWaveform] = useState<number[]>(createIdleWaveform);
  const [liveCaption, setLiveCaption] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<RecitationFeedbackResult | null>(null);
  const [teacherAudioBase64, setTeacherAudioBase64] = useState<string | null>(null);
  const [teacherAudioMime, setTeacherAudioMime] = useState<string>('audio/wav');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [synthesizingVoice, setSynthesizingVoice] = useState(false);
  const [isPlayingTeacherVoice, setIsPlayingTeacherVoice] = useState(false);
  const [isPlayingReference, setIsPlayingReference] = useState(false);
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  const [micPermissionState, setMicPermissionState] = useState<PermissionState | 'unknown'>('unknown');
  const [textDisplayMode, setTextDisplayMode] = useState<'full' | 'blur' | 'first_word'>('full');
  const [revealedWordIndices, setRevealedWordIndices] = useState<number[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const liveSpeechRef = useRef<{ stop: () => void } | null>(null);
  const teacherAudioRef = useRef<HTMLAudioElement | null>(null);
  const referenceAudioRef = useRef<HTMLAudioElement | null>(null);
  const analysisAbortRef = useRef<AbortController | null>(null);
  const cancelledRecordingRef = useRef(false);

  const stopTeacherAudio = useCallback(() => {
    if (teacherAudioRef.current) {
      teacherAudioRef.current.pause();
      teacherAudioRef.current.currentTime = 0;
      teacherAudioRef.current = null;
    }
    setIsPlayingTeacherVoice(false);
  }, []);

  const stopReferenceAudio = useCallback(() => {
    if (referenceAudioRef.current) {
      referenceAudioRef.current.pause();
      referenceAudioRef.current.currentTime = 0;
      referenceAudioRef.current = null;
    }
    setIsPlayingReference(false);
  }, []);

  const teardownRecordingResources = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (liveSpeechRef.current) {
      liveSpeechRef.current.stop();
      liveSpeechRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setWaveform(createIdleWaveform());
  }, []);

  // Reset session cleanly when the target passage changes
  useEffect(() => {
    cancelledRecordingRef.current = true;
    analysisAbortRef.current?.abort();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    teardownRecordingResources();
    stopTeacherAudio();
    stopReferenceAudio();
    setPhase('idle');
    setElapsedSeconds(0);
    setLiveCaption('');
    setErrorMessage(null);
    setFeedback(null);
    setTeacherAudioBase64(null);
    setVoiceNotice(null);
    setRevealedWordIndices([]);
  }, [target.referenceKey, target.arabic, teardownRecordingResources, stopTeacherAudio, stopReferenceAudio]);

  // Passively observe microphone permission state without triggering a prompt
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    let active = true;
    let statusRef: PermissionStatus | null = null;
    const syncState = () => {
      if (active && statusRef) {
        setMicPermissionState(statusRef.state);
      }
    };
    void navigator.permissions
      .query({ name: 'microphone' as PermissionName })
      .then((status) => {
        if (!active) return;
        statusRef = status;
        setMicPermissionState(status.state);
        status.addEventListener('change', syncState);
      })
      .catch(() => {
        // Permissions API for microphone is unsupported on some browsers (e.g. Safari)
      });
    return () => {
      active = false;
      statusRef?.removeEventListener('change', syncState);
    };
  }, []);

  // Full cleanup on unmount
  useEffect(() => {
    return () => {
      cancelledRecordingRef.current = true;
      analysisAbortRef.current?.abort();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore stop errors
        }
      }
      teardownRecordingResources();
      stopTeacherAudio();
      stopReferenceAudio();
    };
  }, [teardownRecordingResources, stopTeacherAudio, stopReferenceAudio]);

  const playTeacherAudioData = useCallback(
    (base64: string, mime: string) => {
      stopReferenceAudio();
      stopTeacherAudio();
      setVoiceNotice(null);
      try {
        const audio = new Audio(`data:${mime};base64,${base64}`);
        teacherAudioRef.current = audio;
        audio.onended = () => {
          setIsPlayingTeacherVoice(false);
        };
        audio.onerror = () => {
          setIsPlayingTeacherVoice(false);
          setVoiceNotice('Unable to decode teacher audio playback on this device.');
        };
        setIsPlayingTeacherVoice(true);
        void audio.play().catch((err) => {
          setIsPlayingTeacherVoice(false);
          const isAutoplayBlocked =
            err instanceof DOMException && err.name === 'NotAllowedError';
          setVoiceNotice(
            isAutoplayBlocked
              ? 'Browser autoplay paused teacher voice — tap "Play Voice Feedback" to listen.'
              : 'Unable to start teacher voice automatically. Tap "Play Voice Feedback" to listen.',
          );
        });
      } catch {
        setIsPlayingTeacherVoice(false);
        setVoiceNotice('Unable to start teacher voice playback.');
      }
    },
    [stopReferenceAudio, stopTeacherAudio],
  );

  const toggleReferenceAudio = useCallback(() => {
    if (!target.audioUrl) return;
    if (isPlayingReference) {
      stopReferenceAudio();
      return;
    }
    stopTeacherAudio();
    try {
      const audio = new Audio(target.audioUrl);
      referenceAudioRef.current = audio;
      audio.onended = () => setIsPlayingReference(false);
      audio.onerror = () => {
        setIsPlayingReference(false);
        showToast({
          title: 'Reference audio unavailable',
          description: 'Please check your connection or switch reciter in Display Settings.',
          variant: 'warning',
        });
      };
      setIsPlayingReference(true);
      void audio.play().catch((err) => {
        setIsPlayingReference(false);
        const isAutoplayBlocked =
          err instanceof DOMException && err.name === 'NotAllowedError';
        showToast({
          title: isAutoplayBlocked ? 'Audio playback blocked' : 'Reference audio unavailable',
          description: isAutoplayBlocked
            ? 'Tap "Listen First" again or unmute audio output in your browser.'
            : 'Please check your internet connection or try another reciter.',
          variant: 'warning',
        });
      });
    } catch {
      setIsPlayingReference(false);
    }
  }, [target.audioUrl, isPlayingReference, stopReferenceAudio, stopTeacherAudio, showToast]);

  const submitAudioForAnalysis = useCallback(
    async (blob: Blob, rawMime: string) => {
      setPhase('analyzing');
      setErrorMessage(null);
      setVoiceNotice(null);

      const controller = new AbortController();
      analysisAbortRef.current = controller;

      try {
        const audioBase64 = await blobToBase64(blob);
        const cleanMime = rawMime.split(';')[0].trim().toLowerCase() || 'audio/webm';
        const result = await analyzeRecitationAudio(
          {
            audioBase64,
            mimeType: cleanMime,
            targetKind: target.kind,
            referenceLabel: target.referenceLabel,
            expectedArabic: target.arabic,
            expectedTranslation: target.translation,
            feedbackLanguage: effectiveFeedbackLanguage,
            pace: recitationPace,
            enableVoiceFeedback: effectiveVoiceOn,
            voiceName: effectiveVoiceName,
          },
          controller.signal,
        );

        if (result.usage) {
          syncServerAiUsage(result.usage);
        }
        recordRecitationUsage();
        if (effectiveVoiceOn && result.voiceAudioBase64) {
          recordRecitationVoiceUsage();
        }
        if (result.feedback.corrections && result.feedback.corrections.length > 0) {
          logRecitationMistakes(target, result.feedback.corrections);
        }
        const updatedHistory = appendRecitationHistory({
          kind: target.kind,
          referenceKey: target.referenceKey,
          referenceLabel: target.referenceLabel,
          overallScore: result.feedback.overallScore,
          tajweedScore: result.feedback.tajweedScore,
          makharijScore: result.feedback.makharijScore,
          fluencyScore: result.feedback.fluencyScore,
          verdict: result.feedback.verdict,
        });
        onHistoryUpdated?.(updatedHistory);

        setFeedback(result.feedback);
        setTeacherAudioBase64(result.voiceAudioBase64);
        setTeacherAudioMime(result.voiceMimeType || 'audio/wav');
        setVoiceNotice(result.voiceError);
        setPhase('result');

        if (effectiveVoiceOn && result.voiceAudioBase64) {
          playTeacherAudioData(result.voiceAudioBase64, result.voiceMimeType || 'audio/wav');
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof AiApiError) {
          if (err.code === 'PLUS_REQUIRED' || err.code === 'QUOTA_REACHED') {
            if (catalog.premiumMembershipEnabled) {
              openMembershipModal(err.recommendedPackId || err.featureId || 'ai_recitation_tutor');
            }
          } else if (err.code === 'AUTH_REQUIRED') {
            showToast({
              title: 'Sign in required',
              description: 'Please sign in with Google to run AI recitation analysis.',
              variant: 'info',
            });
          }
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to analyze your recitation right now. Please try again.';
        setErrorMessage(msg);
        setPhase('error');
      }
    },
    [
      target,
      effectiveFeedbackLanguage,
      recitationPace,
      effectiveVoiceOn,
      effectiveVoiceName,
      catalog.premiumMembershipEnabled,
      openMembershipModal,
      showToast,
      syncServerAiUsage,
      recordRecitationUsage,
      recordRecitationVoiceUsage,
      logRecitationMistakes,
      onHistoryUpdated,
      playTeacherAudioData,
    ],
  );

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        teardownRecordingResources();
        setPhase('idle');
      }
    }
  }, [teardownRecordingResources]);

  const startRecording = useCallback(async () => {
    if (!recitation.enabled) {
      showToast({
        title: 'AI Recitation Tutor is paused',
        description: 'An administrator has temporarily disabled AI recitation coaching.',
        variant: 'warning',
      });
      return;
    }

    if (!isSignedIn || recitation.reason === 'auth_required') {
      void signIn();
      return;
    }

    if (!recitation.canUse) {
      if (catalog.premiumMembershipEnabled) {
        openMembershipModal('ai_recitation_tutor');
      } else {
        showToast({
          title: 'Daily AI recitation limit reached',
          description: 'Your free daily allowance resets at 00:00 UTC.',
          variant: 'warning',
        });
      }
      return;
    }

    if (!isMicrophoneSupported()) {
      setErrorMessage(
        'Microphone recording is not supported in this browser. Please use Chrome, Safari, or Edge.',
      );
      setPhase('error');
      return;
    }

    stopReferenceAudio();
    stopTeacherAudio();
    setErrorMessage(null);
    setLiveCaption('');
    setElapsedSeconds(0);
    cancelledRecordingRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const mimeType = pickSupportedAudioMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      // Set up real-time amplitude visualizer
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioCtx();
        audioContextRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const renderWave = () => {
          analyser.getByteFrequencyData(dataArray);
          const bars: number[] = [];
          const step = Math.max(1, Math.floor(dataArray.length / WAVEFORM_BARS));
          for (let i = 0; i < WAVEFORM_BARS; i++) {
            const val = dataArray[i * step] ?? 0;
            bars.push(Math.max(0.14, Math.min(1, val / 190)));
          }
          setWaveform(bars);
          rafRef.current = window.requestAnimationFrame(renderWave);
        };
        rafRef.current = window.requestAnimationFrame(renderWave);
      } catch {
        // Fallback gently if Web Audio visualizer is restricted
      }

      if (recitationCaptionsEnabled) {
        liveSpeechRef.current = startLiveArabicCaptions((transcript) => {
          setLiveCaption(transcript);
        });
      }

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const recordedChunks = chunksRef.current;
        const actualMime = recorder.mimeType || mimeType || 'audio/webm';
        teardownRecordingResources();

        if (cancelledRecordingRef.current) {
          setPhase('idle');
          return;
        }

        const blob = new Blob(recordedChunks, { type: actualMime });
        if (blob.size < 800) {
          setErrorMessage(
            'Your recording was very short or silent. Please recite clearly for at least 2 seconds.',
          );
          setPhase('error');
          return;
        }

        void submitAudioForAnalysis(blob, actualMime);
      };

      recorder.start(250);
      setPhase('recording');

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAt) / 1000);
        setElapsedSeconds(secs);
        if (secs >= MAX_RECORDING_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch (err) {
      teardownRecordingResources();
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicPermissionState('denied');
        setErrorMessage(
          'Microphone permission was denied. Please allow microphone access in your browser site settings and try again.',
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setErrorMessage('No microphone was detected on this device.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setErrorMessage(
          'Your microphone appears to be in use by another app or tab. Close other audio apps and try again.',
        );
      } else if (name === 'AbortError') {
        setErrorMessage('Microphone initialization was interrupted. Please tap Start Reciting again.');
      } else if (name === 'SecurityError') {
        setErrorMessage(
          'Microphone access requires a secure HTTPS connection with microphone permissions enabled.',
        );
      } else {
        setErrorMessage('Unable to start microphone recording. Please check your audio device.');
      }
      setPhase('error');
    }
  }, [
    recitation.enabled,
    recitation.canUse,
    recitation.reason,
    isSignedIn,
    signIn,
    catalog.premiumMembershipEnabled,
    recitationCaptionsEnabled,
    openMembershipModal,
    showToast,
    stopRecording,
    stopReferenceAudio,
    stopTeacherAudio,
    submitAudioForAnalysis,
    teardownRecordingResources,
  ]);

  const handleToggleTeacherVoicePlayback = async () => {
    if (!feedback) return;
    if (isPlayingTeacherVoice) {
      stopTeacherAudio();
      return;
    }
    if (teacherAudioBase64) {
      playTeacherAudioData(teacherAudioBase64, teacherAudioMime);
      return;
    }
    if (!voice.enabled) {
      showToast({
        title: 'Teacher voice synthesis is paused',
        description: 'Written captions remain available below.',
        variant: 'info',
      });
      return;
    }
    if (!isSignedIn || voice.reason === 'auth_required') {
      void signIn();
      return;
    }
    if (!voice.canUse) {
      if (catalog.premiumMembershipEnabled) {
        openMembershipModal('ai_recitation_voice');
      } else {
        showToast({
          title: 'Daily spoken teacher voice allowance reached',
          description: 'Written coaching captions remain available below.',
          variant: 'info',
        });
      }
      return;
    }
    setSynthesizingVoice(true);
    setVoiceNotice(null);
    try {
      const synth = await synthesizeRecitationVoice(
        feedback.spokenFeedbackScript,
        effectiveVoiceName,
      );
      if (synth.usage) {
        syncServerAiUsage(synth.usage);
      }
      recordRecitationVoiceUsage();
      setTeacherAudioBase64(synth.voiceAudioBase64);
      setTeacherAudioMime(synth.voiceMimeType);
      playTeacherAudioData(synth.voiceAudioBase64, synth.voiceMimeType);
    } catch (err) {
      if (err instanceof AiApiError && (err.code === 'PLUS_REQUIRED' || err.code === 'QUOTA_REACHED')) {
        if (catalog.premiumMembershipEnabled) {
          openMembershipModal(err.featureId || 'ai_recitation_voice');
        }
      }
      setVoiceNotice(
        err instanceof Error ? err.message : 'Teacher voice is temporarily unavailable.',
      );
    } finally {
      setSynthesizingVoice(false);
    }
  };

  if (!recitation.enabled) {
    return (
      <div className="p-6 rounded-[var(--ds-radius-card)] bg-surface border border-hairline text-center space-y-2">
        <Microphone className="w-7 h-7 text-ink-muted mx-auto" />
        <p className="text-sm font-semibold text-ink">AI Recitation Tutor is temporarily paused</p>
        <p className="text-xs text-ink-muted max-w-md mx-auto">
          Your Quran reader, audio recitations, and Hadith library remain 100% available.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Quota & Output Mode Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-hairline">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink-muted">
          <span className="font-semibold text-ink">
            {target.kind === 'quran' ? 'Quran Tajweed Coach' : 'Arabic Hadith Coach'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {!isSignedIn
              ? 'Sign in for daily free checks'
              : recitation.isUnlimited
                ? 'Open access'
                : recitation.reason === 'plus_required'
                  ? 'Plus Core or Add-On required'
                  : `${recitation.remainingToday} of ${recitation.dailyLimit} checks left today`}
          </span>
          {catalog.premiumMembershipEnabled && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => openMembershipModal()}
                className="font-semibold text-accent hover:underline inline-flex items-center gap-1"
              >
                <Sparkle className="w-3.5 h-3.5" weight="fill" />
                <span>
                  {membership.effectiveTier === 'premium'
                    ? membership.isTrialActive
                      ? `Trial · ${membership.trialDaysRemaining}d left`
                      : 'Manage Plan & Add-Ons'
                    : 'Free Forever, Plus & Add-Ons'}
                </span>
              </button>
            </>
          )}
        </div>

        {/* Inline Configurable Voice & Caption Toggles */}
        <div className="flex items-center gap-1.5">
          {voice.enabled && (
            <button
              type="button"
              onClick={() => {
                if (!isSignedIn) {
                  void signIn();
                  return;
                }
                if (!voice.canUse && catalog.premiumMembershipEnabled) {
                  openMembershipModal('voice_coach');
                  return;
                }
                updatePreferences({ recitationVoiceEnabled: !recitationVoiceEnabled });
              }}
              aria-pressed={effectiveVoiceOn}
              className={`min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 rounded-[var(--ds-radius-control)] border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                effectiveVoiceOn
                  ? 'border-accent/40 bg-accent-soft text-accent'
                  : 'border-hairline bg-surface text-ink-muted hover:text-ink'
              }`}
            >
              {!voice.canUse ? (
                <Lock className="w-3.5 h-3.5 text-accent" />
              ) : effectiveVoiceOn ? (
                <SpeakerHigh className="w-3.5 h-3.5" weight="fill" />
              ) : (
                <SpeakerSlash className="w-3.5 h-3.5" />
              )}
              <span>
                {!voice.canUse
                  ? voice.reason === 'quota_reached'
                    ? 'Voice Limit'
                    : 'Voice · Add-On'
                  : `Voice ${effectiveVoiceOn ? 'On' : 'Off'}`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              updatePreferences({ recitationCaptionsEnabled: !recitationCaptionsEnabled })
            }
            aria-pressed={recitationCaptionsEnabled}
            className={`min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 rounded-[var(--ds-radius-control)] border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              recitationCaptionsEnabled
                ? 'border-accent/40 bg-accent-soft text-accent'
                : 'border-hairline bg-surface text-ink-muted hover:text-ink'
            }`}
          >
            <ClosedCaptioning
              className="w-3.5 h-3.5"
              weight={recitationCaptionsEnabled ? 'fill' : 'regular'}
            />
            <span>Captions {recitationCaptionsEnabled ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowVoiceSettings((v) => !v)}
            aria-expanded={showVoiceSettings}
            aria-label="Configure voice and coaching language"
            className={`min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 rounded-[var(--ds-radius-control)] border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              showVoiceSettings
                ? 'border-hairline-strong bg-subtle text-ink'
                : 'border-hairline bg-surface text-ink-muted hover:text-ink'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Options</span>
          </button>
        </div>
      </div>

      {/* Expandable Voice Persona & Feedback Language Options */}
      {showVoiceSettings && (
        <div className="p-4 rounded-[var(--ds-radius-card)] bg-subtle border border-hairline grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="recitation-voice-select"
                className="block text-[11px] font-semibold text-ink-muted"
              >
                Teacher Voice Persona
              </label>
              {!personas.canUse && catalog.premiumMembershipEnabled && (
                <button
                  type="button"
                  onClick={() => openMembershipModal('ai_recitation_personas')}
                  className="text-[11px] font-semibold text-accent hover:underline inline-flex items-center gap-1"
                >
                  <Lock className="w-3 h-3" />
                  <span>Unlock all 5</span>
                </button>
              )}
            </div>
            <Select
              id="recitation-voice-select"
              value={effectiveVoiceName}
              onChange={(e) => {
                const chosen = e.target.value as RecitationVoiceName;
                if (!personas.canUse && chosen !== 'Kore') {
                  if (catalog.premiumMembershipEnabled) {
                    openMembershipModal('ai_recitation_personas');
                  }
                  return;
                }
                updatePreferences({ recitationVoiceName: chosen });
              }}
              disabled={!voice.enabled}
            >
              {RECITATION_VOICE_OPTIONS.map((opt) => {
                const locked = !personas.canUse && opt.id !== 'Kore';
                return (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} — {opt.descriptor}
                    {locked ? ' (Plus)' : ''}
                  </option>
                );
              })}
            </Select>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="recitation-language-select"
                className="block text-[11px] font-semibold text-ink-muted"
              >
                Coaching Language
              </label>
              {!bilingual.canUse && catalog.premiumMembershipEnabled && (
                <button
                  type="button"
                  onClick={() => openMembershipModal('ai_recitation_bilingual')}
                  className="text-[11px] font-semibold text-accent hover:underline inline-flex items-center gap-1"
                >
                  <Lock className="w-3 h-3" />
                  <span>Arabic &amp; Bilingual · Plus</span>
                </button>
              )}
            </div>
            <Select
              id="recitation-language-select"
              value={effectiveFeedbackLanguage}
              onChange={(e) => {
                const chosen = e.target.value as RecitationFeedbackLanguage;
                if (!bilingual.canUse && chosen !== 'english') {
                  if (catalog.premiumMembershipEnabled) {
                    openMembershipModal('ai_recitation_bilingual');
                  }
                  return;
                }
                updatePreferences({
                  recitationFeedbackLanguage: chosen,
                });
              }}
            >
              {RECITATION_LANGUAGE_OPTIONS.map((opt) => {
                const locked = !bilingual.canUse && opt.id !== 'english';
                return (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                    {locked ? ' (Plus)' : ''}
                  </option>
                );
              })}
            </Select>
          </div>
        </div>
      )}

      {/* Target Arabic Scripture Plate with Blur-to-Recite Peek & Recitation Pace */}
      <div className="p-5 rounded-[var(--ds-radius-card)] bg-surface border border-hairline space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink-muted truncate">
              {target.referenceLabel}
            </p>
            {target.subtitle && (
              <p className="text-xs text-ink-muted truncate mt-0.5">{target.subtitle}</p>
            )}
          </div>
          {target.audioUrl && (
            <button
              type="button"
              onClick={toggleReferenceAudio}
              className="shrink-0 min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-[var(--ds-radius-control)] border border-hairline-strong bg-subtle hover:bg-canvas text-xs font-medium text-ink inline-flex items-center gap-1.5 transition-colors"
            >
              {isPlayingReference ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-accent" weight="fill" />
                  <span>Pause Model</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-accent" weight="fill" />
                  <span>Listen First</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Display Mode (Blur-to-Recite) & Recitation Pace Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-hairline text-[11px]">
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-semibold text-ink-muted mr-1">
              Mushaf Peek:
            </span>
            {(
              [
                { id: 'full', label: 'Full Text' },
                { id: 'blur', label: 'Blur Words' },
                { id: 'first_word', label: '1st Word Only' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setTextDisplayMode(mode.id);
                  setRevealedWordIndices([]);
                }}
                aria-pressed={textDisplayMode === mode.id}
                className={`min-h-[44px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-[var(--ds-radius-inset)] border font-medium transition-colors whitespace-nowrap ${
                  textDisplayMode === mode.id
                    ? 'bg-accent text-accent-ink border-transparent'
                    : 'bg-canvas border-hairline text-ink-muted hover:text-ink'
                }`}
              >
                {mode.label}
              </button>
            ))}
            {textDisplayMode !== 'full' && revealedWordIndices.length > 0 && (
              <button
                type="button"
                onClick={() => setRevealedWordIndices([])}
                className="min-h-[44px] sm:min-h-[30px] px-2.5 sm:px-2 text-accent hover:underline font-medium"
              >
                Re-blur
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="font-semibold text-ink-muted mr-1">
              Pace:
            </span>
            {RECITATION_PACE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                title={opt.hint}
                onClick={() => updatePreferences({ recitationPace: opt.id })}
                aria-pressed={recitationPace === opt.id}
                className={`min-h-[44px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-[var(--ds-radius-inset)] border font-medium transition-colors whitespace-nowrap ${
                  recitationPace === opt.id
                    ? 'bg-accent-soft text-accent border-accent/40 font-semibold'
                    : 'bg-canvas border-hairline text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {textDisplayMode === 'full' ? (
          <p
            dir="rtl"
            lang="ar"
            className={`font-arabic elder-arabic text-right text-ink leading-[2.15] select-text ${
              compact ? 'text-2xl sm:text-[28px]' : 'text-[28px] sm:text-[34px]'
            }`}
          >
            {target.arabic}
          </p>
        ) : (
          <div className="space-y-2">
            <div
              dir="rtl"
              lang="ar"
              className={`font-arabic elder-arabic text-right leading-[2.2] flex flex-wrap gap-x-2.5 gap-y-1.5 ${
                compact ? 'text-2xl sm:text-[28px]' : 'text-[28px] sm:text-[34px]'
              }`}
            >
              {target.arabic
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .map((word, idx) => {
                  const isVisible =
                    (textDisplayMode === 'first_word' && idx === 0) ||
                    revealedWordIndices.includes(idx);
                  return (
                    <button
                      key={`${idx}_${word}`}
                      type="button"
                      onClick={() =>
                        setRevealedWordIndices((prev) =>
                          prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
                        )
                      }
                      title={isVisible ? 'Tap to blur word' : 'Tap to peek word'}
                      className={`px-1 rounded-[var(--ds-radius-inset)] transition-all cursor-pointer select-none ${
                        isVisible
                          ? 'text-ink'
                          : 'text-ink/50 blur-[6px] hover:blur-[3px] bg-subtle/40'
                      }`}
                    >
                      {word}
                    </button>
                  );
                })}
            </div>
            <p className="text-[11px] text-ink-muted">
              {textDisplayMode === 'first_word'
                ? 'Memory check: only the opening word is shown. Tap any blurred word to peek.'
                : 'Memory check: tap any blurred word individually to peek while reciting.'}
            </p>
          </div>
        )}

        {target.transliteration && (
          <p className="text-xs italic text-ink-muted leading-relaxed border-t border-hairline pt-3">
            {target.transliteration}
          </p>
        )}

        {target.translation && (
          <p className="text-xs sm:text-sm elder-body text-ink-muted leading-relaxed border-t border-hairline pt-3">
            {target.translation}
          </p>
        )}
      </div>

      {/* Recording Control Deck */}
      <div className="p-5 rounded-[var(--ds-radius-card)] bg-surface border border-hairline space-y-4">
        {!recitation.canUse && phase !== 'recording' && phase !== 'analyzing' ? (
          recitation.reason === 'auth_required' ? (
            <div className="py-2 space-y-3">
              <p className="text-xs text-ink-muted text-center max-w-lg mx-auto">
                Reference reciter playback above is open for guests — sign in with Google to unlock live microphone Tajweed checks and spoken coaching.
              </p>
              <SignInBenefitsCard
                catalog={catalog}
                isSignedIn={false}
                variant="compact"
                showDescriptions
                onSignIn={() => void signIn()}
                secondaryAction={
                  catalog.premiumMembershipEnabled ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openMembershipModal('ai_recitation_tutor')}
                    >
                      <span>Compare Plans</span>
                    </Button>
                  ) : undefined
                }
                className="max-w-lg mx-auto"
              />
            </div>
          ) : (
            <div className="text-center py-3 space-y-3">
              <p className="text-sm font-semibold text-ink">
                {recitation.reason === 'plus_required'
                  ? 'AI Recitation Tutor is included with Nimat Plus'
                  : `You have used today's ${recitation.dailyLimit} free AI recitation checks`}
              </p>
              <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
                {recitation.reason === 'plus_required'
                  ? 'Core Quran reading, reciter audio, Hadith library, and Hifz remain completely free forever.'
                  : 'Your free daily allowance resets at 00:00 UTC. Core Quran reading, audio reciters, and the Hadith library remain completely free forever.'}
              </p>
              {catalog.premiumMembershipEnabled && (
                <div className="pt-1">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => openMembershipModal('ai_recitation_tutor')}
                  >
                    <Sparkle className="w-4 h-4" weight="fill" />
                    <span>Explore Nimat Plus</span>
                  </Button>
                </div>
              )}
            </div>
          )
        ) : (
          <div className="flex flex-col items-center gap-4">
            {/* Waveform & Timer */}
            <div className="w-full max-w-md flex flex-col items-center gap-2">
              <div
                className="h-10 w-full flex items-center justify-center gap-1.5"
                aria-hidden="true"
              >
                {waveform.map((level, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 rounded-full transition-all duration-75 ${
                      phase === 'recording'
                        ? 'bg-accent'
                        : phase === 'analyzing'
                          ? 'bg-accent/50 animate-pulse'
                          : 'bg-hairline-strong'
                    }`}
                    style={{
                      height: `${Math.round(level * 36)}px`,
                    }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2 text-xs text-ink-muted tabular-nums">
                {phase === 'recording' && (
                  <span className="inline-block w-2 h-2 rounded-full bg-danger animate-pulse" />
                )}
                <span>
                  {phase === 'recording'
                    ? `Recording · ${formatDurationSeconds(elapsedSeconds)} / ${formatDurationSeconds(MAX_RECORDING_SECONDS)}`
                    : phase === 'analyzing'
                      ? 'Listening carefully to Makharij, Tajweed, and fluency…'
                      : 'Tap to recite aloud in a quiet room'}
                </span>
              </div>
            </div>

            {/* Primary Record / Stop Button */}
            <div className="flex items-center gap-3">
              {phase === 'recording' ? (
                <>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={stopRecording}
                    className="!bg-danger hover:opacity-92 !text-canvas"
                  >
                    <Stop className="w-4 h-4" weight="fill" />
                    <span>Finish &amp; Evaluate</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      cancelledRecordingRef.current = true;
                      stopRecording();
                    }}
                  >
                    Cancel
                  </Button>
                </>
              ) : (
                <Button
                  variant="primary"
                  size="md"
                  disabled={phase === 'analyzing'}
                  onClick={() => void startRecording()}
                >
                  <Microphone className="w-4 h-4" weight="fill" />
                  <span>
                    {phase === 'analyzing'
                      ? 'Evaluating Recitation…'
                      : phase === 'result'
                        ? 'Recite Again'
                        : 'Start Reciting'}
                  </span>
                </Button>
              )}
            </div>

            {micPermissionState === 'denied' && phase !== 'recording' && phase !== 'error' && (
              <p className="text-[11px] text-warning text-center max-w-md">
                Microphone access is currently blocked in browser site settings. Allow microphone
                access for this site before reciting.
              </p>
            )}

            {isSignedIn &&
              phase !== 'recording' &&
              phase !== 'analyzing' &&
              ((!recitation.isUnlimited && recitation.remainingToday <= 1) ||
                (effectiveVoiceOn &&
                  voice.canUse &&
                  !voice.isUnlimited &&
                  voice.remainingToday <= 1)) && (
                <div className="w-full max-w-md rounded-[var(--ds-radius-control)] border border-gold/40 bg-subtle px-3 py-2 text-[11px] sm:text-xs text-ink flex flex-wrap items-center justify-between gap-2">
                  <span className="tabular-nums">
                    {!recitation.isUnlimited && recitation.remainingToday <= 1 ? (
                      <>
                        <strong className="font-semibold text-gold">
                          {recitation.remainingToday} free check left today
                        </strong>{' '}
                        <span className="text-ink-muted">· Resets 00:00 UTC</span>
                      </>
                    ) : (
                      <>
                        <strong className="font-semibold text-gold">
                          {voice.remainingToday} spoken voice reply left today
                        </strong>{' '}
                        <span className="text-ink-muted">· Text coaching stays available</span>
                      </>
                    )}
                  </span>
                  {catalog.premiumMembershipEnabled && (
                    <button
                      type="button"
                      onClick={() =>
                        openMembershipModal(
                          !recitation.isUnlimited && recitation.remainingToday <= 1
                            ? 'ai_recitation_tutor'
                            : 'ai_recitation_voice',
                        )
                      }
                      className="font-semibold text-accent hover:underline whitespace-nowrap"
                    >
                      Explore Plus
                    </button>
                  )}
                </div>
              )}

            {/* Optional Live Browser Arabic Caption while recording */}
            {phase === 'recording' && recitationCaptionsEnabled && (
              <div className="w-full pt-3 border-t border-hairline">
                <p className="text-[11px] font-semibold text-ink-muted mb-1">
                  Live Captions
                </p>
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-arabic elder-arabic text-lg text-ink text-right min-h-[28px] leading-relaxed"
                >
                  {liveCaption || 'جاري الاستماع لتلاوتك…'}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Error State */}
      {phase === 'error' && errorMessage && (
        <AlertBanner tone="danger" className="rounded-[var(--ds-radius-card)] p-4 flex items-start gap-3">
          <WarningCircle className="w-5 h-5 text-danger shrink-0 mt-0.5" />
          <div className="space-y-2 flex-1">
            <p className="text-xs sm:text-sm text-ink leading-relaxed">{errorMessage}</p>
            <Button variant="secondary" size="sm" onClick={() => setPhase('idle')}>
              <ArrowCounterClockwise className="w-3.5 h-3.5" />
              <span>Try Again</span>
            </Button>
          </div>
        </AlertBanner>
      )}

      {/* Teacher Evaluation & Coaching Report */}
      {phase === 'result' && feedback && (
        <div className="space-y-4 animate-fade-in">
          {/* Score Strip */}
          <div className="rounded-[var(--ds-radius-card)] bg-surface border border-hairline overflow-hidden">
            <div className="px-5 py-3.5 border-b border-hairline flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-accent" weight="fill" />
                <span className="text-sm font-semibold text-ink">{feedback.verdict}</span>
              </div>
              <span className="text-xs text-ink-muted tabular-nums">
                Overall {feedback.overallScore}%
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-hairline">
              {[
                { label: 'Overall', value: feedback.overallScore },
                {
                  label: target.kind === 'quran' ? 'Tajweed' : 'Harakat',
                  value: feedback.tajweedScore,
                },
                { label: 'Makharij', value: feedback.makharijScore },
                { label: 'Fluency', value: feedback.fluencyScore },
              ].map((metric) => (
                <div key={metric.label} className="px-4 py-3.5 text-center">
                  <p className="text-[11px] font-medium text-ink-muted">
                    {metric.label}
                  </p>
                  <p className="mt-1 font-display text-2xl font-semibold text-ink tabular-nums">
                    {metric.value}
                    <span className="text-xs font-normal text-ink-muted">%</span>
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Spoken Teacher Voice + Captions Card */}
          <div className="p-5 rounded-[var(--ds-radius-card)] bg-surface border border-hairline space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-accent">
                  Personal Teacher Feedback
                </p>
                <p className="text-xs text-ink-muted mt-0.5">
                  Voice: {effectiveVoiceName} · {effectiveVoiceOn ? 'Audio enabled' : 'Audio muted'}
                </p>
              </div>

              {voice.enabled && (
                <Button
                  variant={isPlayingTeacherVoice ? 'primary' : 'secondary'}
                  size="sm"
                  disabled={synthesizingVoice}
                  onClick={() => void handleToggleTeacherVoicePlayback()}
                >
                  {isPlayingTeacherVoice ? (
                    <>
                      <Pause className="w-3.5 h-3.5" weight="fill" />
                      <span>Pause Teacher</span>
                    </>
                  ) : (
                    <>
                      {!voice.canUse && !teacherAudioBase64 ? (
                        <Lock className="w-3.5 h-3.5 text-accent" />
                      ) : (
                        <SpeakerHigh className="w-3.5 h-3.5" weight="fill" />
                      )}
                      <span>
                        {synthesizingVoice
                          ? 'Preparing Voice…'
                          : teacherAudioBase64
                            ? 'Play Voice Feedback'
                            : !voice.canUse
                              ? 'Unlock Voice Feedback'
                              : 'Speak Feedback'}
                      </span>
                    </>
                  )}
                </Button>
              )}
            </div>

            {voiceNotice && (
              <p className="text-xs text-ink-muted">{voiceNotice}</p>
            )}

            {recitationCaptionsEnabled ? (
              <div className="space-y-3 pt-1">
                <p className="text-sm elder-body text-ink leading-relaxed">
                  {feedback.spokenFeedbackScript || feedback.encouragement}
                </p>

                {feedback.heardTranscript && (
                  <div className="pt-3 border-t border-hairline">
                    <p className="text-[11px] font-semibold text-ink-muted mb-1">
                      What the Teacher Heard
                    </p>
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-arabic elder-arabic text-xl text-ink text-right leading-[1.9]"
                    >
                      {feedback.heardTranscript}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-ink-muted italic">
                Written captions are hidden. Toggle &ldquo;Captions On&rdquo; above to read the
                teacher&apos;s transcript.
              </p>
            )}
          </div>

          {/* Specific Word Corrections */}
          {feedback.corrections.length > 0 && (
            <div className="rounded-[var(--ds-radius-card)] bg-surface border border-hairline overflow-hidden">
              <div className="px-5 py-3 border-b border-hairline">
                <p className="text-xs font-semibold text-ink-muted">
                  Focus Points ({feedback.corrections.length})
                </p>
              </div>
              <div className="divide-y divide-hairline">
                {feedback.corrections.map((item, idx) => (
                  <div key={`${item.word}_${idx}`} className="px-5 py-4 space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-arabic elder-arabic text-2xl text-ink leading-relaxed"
                      >
                        {item.word}
                      </span>
                      <span className="text-[11px] font-semibold text-accent">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm elder-body text-ink leading-relaxed">{item.issue}</p>
                    <p className="text-xs elder-body text-ink-muted leading-relaxed">
                      <strong className="text-ink font-medium">How to practice:</strong> {item.tip}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Next Practice Drill */}
          {feedback.nextPracticeDrill && (
            <div className="p-4 rounded-[var(--ds-radius-card)] bg-subtle border border-hairline space-y-1">
              <p className="text-xs font-semibold text-ink-muted">
                Recommended Next Drill
              </p>
              <p className="text-xs sm:text-sm elder-body text-ink leading-relaxed">
                {feedback.nextPracticeDrill}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
