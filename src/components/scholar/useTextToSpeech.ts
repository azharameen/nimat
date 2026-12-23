import { useCallback, useEffect, useRef, useState } from 'react';

export function useTextToSpeech() {
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isSupported, setIsSupported] = useState(false);

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    setIsSupported(typeof window !== 'undefined' && 'speechSynthesis' in window);
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stop = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    utteranceRef.current = null;
    setActiveMessageId(null);
    setIsPlaying(false);
    setIsPaused(false);
  }, []);

  const pause = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && isPlaying) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, [isPlaying]);

  const resume = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  }, [isPaused]);

  const speak = useCallback(
    (messageId: string, text: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }

      // If already playing this message, toggle pause/resume or stop
      if (activeMessageId === messageId) {
        if (isPaused) {
          resume();
          return;
        }
        if (isPlaying) {
          stop();
          return;
        }
      }

      stop();

      // Clean markdown characters from text for natural speech
      const cleaned = text
        .replace(/#{1,6}\s+/g, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/-{3,}/g, '')
        .trim();

      if (!cleaned) return;

      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.rate = 0.95; // Slightly measured, respectful pace
      utterance.pitch = 1.0;

      utterance.onstart = () => {
        setActiveMessageId(messageId);
        setIsPlaying(true);
        setIsPaused(false);
      };

      utterance.onend = () => {
        setActiveMessageId(null);
        setIsPlaying(false);
        setIsPaused(false);
        utteranceRef.current = null;
      };

      utterance.onerror = (e) => {
        // 'interrupted' or 'canceled' are expected when user stops
        if (e.error !== 'interrupted' && e.error !== 'canceled') {
          console.warn('[AI Scholar TTS Error]:', e.error);
        }
        setActiveMessageId(null);
        setIsPlaying(false);
        setIsPaused(false);
        utteranceRef.current = null;
      };

      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    },
    [activeMessageId, isPaused, isPlaying, resume, stop],
  );

  return {
    isSupported,
    activeMessageId,
    isPlaying,
    isPaused,
    speak,
    pause,
    resume,
    stop,
  };
}
