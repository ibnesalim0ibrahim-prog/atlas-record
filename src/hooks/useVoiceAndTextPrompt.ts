import {useCallback, useEffect, useRef, useState} from 'react';
import {getUIStrings} from '../data/i18n';
import type {LanguageCode} from '../types/atlas';
import {fetchWithRetry} from '../utils/networkResilience';

const SPEECH_BCP47: Record<LanguageCode, string> = {
  ar: 'ar-SA',
  fr: 'fr-FR',
  en: 'en-US',
  es: 'es-ES',
  tr: 'tr-TR',
  ur: 'ur-PK',
  id: 'id-ID',
  de: 'de-DE',
  it: 'it-IT',
  pt: 'pt-PT',
};

export interface VoiceAndTextPromptState {
  prompt: string;
  setPrompt: (value: string) => void;
  inputMode: 'voice' | 'write';
  setInputMode: (mode: 'voice' | 'write') => void;
  isListening: boolean;
  isTranscribing: boolean;
  voiceError: string | null;
  setVoiceError: (err: string | null) => void;
  recordedAudio: {base64: string; mimeType: string} | null;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  toggleSpeak: () => Promise<void>;
  selectWriteMode: () => void;
  stopVoiceCapture: () => void;
  prepareSubmission: () => Promise<{
    prompt: string;
    audioBase64?: string;
    audioMimeType?: string;
  } | null>;
}

export function useVoiceAndTextPrompt(
  appLanguage: LanguageCode,
  isOnline: boolean,
): VoiceAndTextPromptState {
  const t = getUIStrings(appLanguage);
  const [prompt, setPrompt] = useState('');
  const [inputMode, setInputMode] = useState<'voice' | 'write'>('write');
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [recordedAudio, setRecordedAudio] = useState<{
    base64: string;
    mimeType: string;
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const speechRecRef = useRef<{stop?: () => void; abort?: () => void} | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    return () => {
      try {
        speechRecRef.current?.abort?.();
      } catch {
        // ignore
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      micStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const stopVoiceCapture = useCallback(() => {
    setIsListening(false);
    try {
      speechRecRef.current?.stop?.();
    } catch {
      // ignore
    }
    speechRecRef.current = null;

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
  }, []);

  const toggleSpeak = useCallback(async () => {
    setInputMode('voice');
    setVoiceError(null);

    if (isListening) {
      stopVoiceCapture();
      return;
    }

    setRecordedAudio(null);

    const SpeechRecCtor =
      (
        window as unknown as {
          SpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            continuous: boolean;
            onresult: ((ev: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
            onerror: (() => void) | null;
            start: () => void;
            stop: () => void;
            abort: () => void;
          };
          webkitSpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            continuous: boolean;
            onresult: ((ev: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
            onerror: (() => void) | null;
            start: () => void;
            stop: () => void;
            abort: () => void;
          };
        }
      ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            continuous: boolean;
            onresult: ((ev: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
            onerror: (() => void) | null;
            start: () => void;
            stop: () => void;
            abort: () => void;
          };
        }
      ).webkitSpeechRecognition;

    let speechRecognizedText = '';
    if (SpeechRecCtor) {
      try {
        const rec = new SpeechRecCtor();
        rec.lang = SPEECH_BCP47[appLanguage] || 'ar-SA';
        rec.interimResults = true;
        rec.continuous = true;
        rec.onresult = (ev) => {
          const parts: string[] = [];
          for (let i = 0; i < ev.results.length; i++) {
            const alt = ev.results[i]?.[0]?.transcript;
            if (alt) parts.push(alt);
          }
          const combined = parts.join(' ').trim();
          if (combined) {
            speechRecognizedText = combined;
            setPrompt(combined);
          }
        };
        rec.onerror = () => {
          // MediaRecorder fallback below handles transcription reliably
        };
        rec.start();
        speechRecRef.current = rec;
      } catch {
        speechRecRef.current = null;
      }
    }

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({audio: true});
        micStreamRef.current = stream;
        audioChunksRef.current = [];
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            audioChunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = async () => {
          stream.getTracks().forEach((tr) => tr.stop());
          micStreamRef.current = null;
          setIsListening(false);
          const mimeType = recorder.mimeType || 'audio/webm';
          const blob = new Blob(audioChunksRef.current, {type: mimeType});
          audioChunksRef.current = [];
          if (blob.size < 400) return;

          const reader = new FileReader();
          reader.onload = async () => {
            const dataUrl = String(reader.result || '');
            const base64 = dataUrl.split(',')[1] || '';
            if (!base64) return;
            setRecordedAudio({base64, mimeType});

            if (!speechRecognizedText && isOnline) {
              setIsTranscribing(true);
              try {
                const res = await fetchWithRetry(
                  '/api/ai/transcribe',
                  {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({
                      audioBase64: base64,
                      mimeType,
                      hintLanguage: appLanguage,
                    }),
                  },
                  {retries: 3, timeoutMs: 9000},
                );
                const data = await res.json();
                if (res.ok && data.transcript) {
                  setPrompt(String(data.transcript).trim());
                }
              } catch {
                // Keep recordedAudio so submit sends audio directly to AI endpoint
              } finally {
                setIsTranscribing(false);
              }
            }
          };
          reader.readAsDataURL(blob);
        };

        recorder.start();
        setIsListening(true);
        return;
      } catch {
        try {
          speechRecRef.current?.abort?.();
        } catch {
          // ignore
        }
        speechRecRef.current = null;
        setVoiceError(t.micPermissionError);
        setInputMode('write');
        textareaRef.current?.focus();
        return;
      }
    }

    if (speechRecRef.current) {
      setIsListening(true);
    } else {
      setVoiceError(t.micPermissionError);
      setInputMode('write');
      textareaRef.current?.focus();
    }
  }, [appLanguage, isListening, isOnline, stopVoiceCapture, t.micPermissionError]);

  const selectWriteMode = useCallback(() => {
    if (isListening) stopVoiceCapture();
    setInputMode('write');
    setVoiceError(null);
    const el = textareaRef.current;
    if (el) {
      el.focus();
      const len = el.value.length;
      try {
        el.setSelectionRange(len, len);
      } catch {
        // ignore selection errors on unsupported inputs
      }
    }
  }, [isListening, stopVoiceCapture]);

  const prepareSubmission = useCallback(async () => {
    if (isListening) {
      stopVoiceCapture();
      await new Promise((r) => window.setTimeout(r, 260));
    }
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt && !recordedAudio?.base64) {
      setVoiceError(t.enterPromptError);
      textareaRef.current?.focus();
      return null;
    }
    setVoiceError(null);
    return {
      prompt: cleanPrompt,
      audioBase64: recordedAudio?.base64,
      audioMimeType: recordedAudio?.mimeType,
    };
  }, [isListening, prompt, recordedAudio, stopVoiceCapture, t.enterPromptError]);

  return {
    prompt,
    setPrompt,
    inputMode,
    setInputMode,
    isListening,
    isTranscribing,
    voiceError,
    setVoiceError,
    recordedAudio,
    textareaRef,
    toggleSpeak,
    selectWriteMode,
    stopVoiceCapture,
    prepareSubmission,
  };
}
