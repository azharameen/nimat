import { useCallback, useEffect, useRef, useState } from 'react';

// Browser Web Speech API type declarations
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    item(index: number): {
      isFinal: boolean;
      length: number;
      item(index: number): { transcript: string };
      [index: number]: { transcript: string };
    };
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

export interface UseSpeechToTextOptions {
  lang?: string;
  onFinalTranscript?: (transcript: string) => void;
  onError?: (errorMessage: string) => void;
}

export function useSpeechToText(options?: UseSpeechToTextOptions) {
  const { lang = 'en-US', onFinalTranscript, onError } = options ?? {};

  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [isSupported, setIsSupported] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const callbacksRef = useRef({ onFinalTranscript, onError });
  useEffect(() => {
    callbacksRef.current = { onFinalTranscript, onError };
  }, [onFinalTranscript, onError]);

  useEffect(() => {
    const win = typeof window !== 'undefined' ? (window as unknown as WindowWithSpeech) : null;
    const SpeechClass = win?.SpeechRecognition || win?.webkitSpeechRecognition;
    setIsSupported(Boolean(SpeechClass));

    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore teardown errors
      }
      recognitionRef.current = null;
    };
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) {
      setIsListening(false);
      setInterimText('');
      return;
    }
    try {
      recognitionRef.current.stop();
    } catch {
      // Ignore
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  const startListening = useCallback(() => {
    const win = typeof window !== 'undefined' ? (window as unknown as WindowWithSpeech) : null;
    const SpeechClass = win?.SpeechRecognition || win?.webkitSpeechRecognition;
    if (!SpeechClass) {
      callbacksRef.current.onError?.(
        'Speech recognition is not supported in this browser. Please type your query.',
      );
      return;
    }

    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore
    }

    try {
      const recognition = new SpeechClass();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = lang;

      recognition.onstart = () => {
        setIsListening(true);
        setInterimText('');
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        let finalChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const transcript = res[0]?.transcript ?? '';
          if (res.isFinal) {
            finalChunk += transcript;
          } else {
            interim += transcript;
          }
        }

        if (finalChunk.trim()) {
          callbacksRef.current.onFinalTranscript?.(finalChunk);
        }
        setInterimText(interim);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (recognitionRef.current !== recognition) return;
        if (event.error === 'no-speech') {
          // Normal timeout when silence, keep listening or quiet exit
          return;
        }
        if (event.error === 'not-allowed') {
          callbacksRef.current.onError?.(
            'Microphone access was denied. Please allow microphone permissions in your browser.',
          );
        } else {
          callbacksRef.current.onError?.(
            `Voice recognition encountered an error (${event.error}). Please try again.`,
          );
        }
        setIsListening(false);
        setInterimText('');
      };

      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;
        setIsListening(false);
        setInterimText('');
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setIsListening(false);
      setInterimText('');
      callbacksRef.current.onError?.(
        err instanceof Error ? err.message : 'Could not initialize microphone.',
      );
    }
  }, [lang]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  return {
    isListening,
    interimText,
    isSupported,
    startListening,
    stopListening,
    toggleListening,
  };
}
