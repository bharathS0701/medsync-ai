import React, { useState, useEffect, useRef } from 'react';
import { Mic, Loader2, Check, AlertCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';
import { speechService } from '../../services/speechService';

interface VoiceInputProps {
  onTranscriptComplete: (transcript: string) => void;
  disabled?: boolean;
  compact?: boolean;
  autoStartSignal?: number;
}

type MicState = 'ready' | 'listening' | 'processing' | 'completed';

export const VoiceInput: React.FC<VoiceInputProps> = ({
  onTranscriptComplete,
  disabled,
  compact = false,
  autoStartSignal = 0
}) => {
  const { language, t } = useLanguage();
  const { isAyush } = useMode();

  const [micState, setMicState] = useState<MicState>('ready');
  const [interimText, setInterimText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastSignalRef = useRef<number>(autoStartSignal);

  const startVoice = () => {
    if (disabled || micState === 'listening') return;

    setErrorMsg(null);
    setInterimText('');
    setMicState('listening');

    const started = speechService.startListening(
      language,
      (transcript, isFinal) => {
        setInterimText(transcript);
        if (isFinal) {
          setMicState('completed');
          setTimeout(() => {
            onTranscriptComplete(transcript);
            setMicState('ready');
            setInterimText('');
          }, 300);
        }
      },
      (err) => {
        setMicState('ready');
        if (err !== 'no-speech' && err !== 'aborted') {
          setErrorMsg('Microphone not accessible. Please type your response.');
        }
      },
      () => {
        setMicState((prev) => {
          if (prev === 'listening') {
            setTimeout(() => setMicState('ready'), 400);
            return 'processing';
          }
          return prev;
        });
      }
    );

    if (!started) {
      setMicState('ready');
    }
  };

  const stopVoice = () => {
    if (micState === 'listening') {
      speechService.stopListening();
      setMicState('processing');
    }
  };

  useEffect(() => {
    if (autoStartSignal > 0 && autoStartSignal !== lastSignalRef.current && !disabled) {
      lastSignalRef.current = autoStartSignal;
      startVoice();
    }
  }, [autoStartSignal, disabled]);

  if (compact) {
    return (
      <div className="relative flex items-center">
        {micState === 'listening' && (
          <div className="absolute -inset-1 rounded-2xl bg-red-400/35 animate-ping pointer-events-none" />
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={micState === 'listening' ? stopVoice : startVoice}
          className={`relative p-2.5 sm:p-3 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-sm transition-all transform active:scale-95 ${
            micState === 'listening'
              ? 'bg-red-500 text-white ring-2 ring-red-200'
              : micState === 'processing'
              ? 'bg-amber-500 text-white'
              : micState === 'completed'
              ? 'bg-emerald-500 text-white'
              : isAyush
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
              : 'bg-blue-600 hover:bg-blue-700 text-white'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
          title={micState === 'listening' ? 'Listening... Click to stop' : t('voice_mic_ready')}
        >
          {micState === 'listening' ? (
            <Mic className="w-5 h-5 animate-pulse" />
          ) : micState === 'processing' ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : micState === 'completed' ? (
            <Check className="w-5 h-5" />
          ) : (
            <Mic className="w-5 h-5" />
          )}
        </button>
        {interimText && (
          <div className="absolute bottom-14 left-0 z-30 bg-slate-900 text-white text-xs font-medium px-3 py-1.5 rounded-xl shadow-lg whitespace-nowrap max-w-xs truncate">
            🎤 "{interimText}"
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center p-4">
      <div className="relative mb-3">
        {micState === 'listening' && (
          <div className="absolute -inset-3 rounded-full bg-red-400/30 animate-ping" />
        )}

        <button
          type="button"
          disabled={disabled}
          onClick={micState === 'listening' ? stopVoice : startVoice}
          className={`relative w-20 h-20 sm:w-24 sm:h-24 rounded-full flex flex-col items-center justify-center shadow-xl transition-all duration-300 transform active:scale-95 ${
            micState === 'listening'
              ? 'bg-red-500 text-white ring-4 ring-red-200'
              : micState === 'processing'
              ? 'bg-amber-500 text-white'
              : micState === 'completed'
              ? 'bg-emerald-500 text-white'
              : isAyush
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white ring-4 ring-emerald-100 hover:scale-105'
              : 'bg-blue-600 hover:bg-blue-700 text-white ring-4 ring-blue-100 hover:scale-105'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
          title={t('voice_mic_ready')}
        >
          {micState === 'listening' ? (
            <Mic className="w-8 h-8 sm:w-10 sm:h-10 animate-bounce" />
          ) : micState === 'processing' ? (
            <Loader2 className="w-8 h-8 sm:w-10 sm:h-10 animate-spin" />
          ) : micState === 'completed' ? (
            <Check className="w-8 h-8 sm:w-10 sm:h-10" />
          ) : (
            <Mic className="w-8 h-8 sm:w-10 sm:h-10" />
          )}
        </button>
      </div>

      <div className="text-center">
        <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
          {micState === 'listening'
            ? t('voice_mic_listening')
            : micState === 'processing'
            ? t('voice_mic_processing')
            : micState === 'completed'
            ? t('voice_mic_done')
            : t('voice_mic_ready')}
        </span>

        {interimText && (
          <p className="mt-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl max-w-sm">
            "{interimText}"
          </p>
        )}

        {errorMsg && (
          <div className="mt-2 flex items-center space-x-1 text-xs text-amber-700 dark:text-amber-300 font-medium">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
};
