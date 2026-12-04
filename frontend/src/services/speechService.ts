import { Language } from '../types';

export class SpeechService {
  private recognition: any = null;
  private isListening: boolean = false;
  private synth: SpeechSynthesis | null = null;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private speechFallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private speechEndDelayTimer: ReturnType<typeof setTimeout> | null = null;
  private speechSessionId: number = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = false;
        this.recognition.interimResults = true;
      }
      if ('speechSynthesis' in window) {
        this.synth = window.speechSynthesis;
      }
    }
  }

  public isSpeechSupported(): boolean {
    return this.recognition !== null;
  }

  public isTtsSupported(): boolean {
    return this.synth !== null;
  }

  public startListening(
    language: Language,
    onResult: (transcript: string, isFinal: boolean) => void,
    onError: (err: any) => void,
    onEnd: () => void
  ): boolean {
    if (!this.recognition) {
      onError(new Error("Speech recognition not supported in this browser"));
      return false;
    }

    try {
      // Never listen while TTS is still speaking
      this.stopSpeaking();

      // Set localized speech recognition language
      const langCodeMap: Record<Language, string> = {
        en: 'en-IN',
        hi: 'hi-IN',
        ta: 'ta-IN'
      };
      this.recognition.lang = langCodeMap[language] || 'en-IN';

      this.recognition.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        if (finalTranscript) {
          onResult(finalTranscript, true);
        } else if (interimTranscript) {
          onResult(interimTranscript, false);
        }
      };

      this.recognition.onerror = (event: any) => {
        this.isListening = false;
        onError(event.error);
      };

      this.recognition.onend = () => {
        this.isListening = false;
        onEnd();
      };

      this.recognition.start();
      this.isListening = true;
      return true;
    } catch (e) {
      this.isListening = false;
      onError(e);
      return false;
    }
  }

  public stopListening(): void {
    if (this.recognition && this.isListening) {
      this.recognition.stop();
      this.isListening = false;
    }
  }

  public speak(text: string, language: Language, onEnd?: () => void): void {
    if (!this.synth) {
      if (onEnd) setTimeout(onEnd, 300);
      return;
    }
    this.stopSpeaking();
    const sessionId = ++this.speechSessionId;

    const utterance = new SpeechSynthesisUtterance(text);
    this.currentUtterance = utterance;
    const langCodeMap: Record<Language, string> = {
      en: 'en-IN',
      hi: 'hi-IN',
      ta: 'ta-IN'
    };
    const targetLang = langCodeMap[language] || 'en-IN';
    utterance.lang = targetLang;
    utterance.rate = 0.95; // Slightly slower for elderly/clear comprehension
    utterance.pitch = 1.0;

    // Pick matching native voice if available in browser
    const voices = this.synth.getVoices();
    const prefix = targetLang.split('-')[0].toLowerCase();
    const matchedVoice = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    let ended = false;
    let started = false;
    const done = (delayMs = 0) => {
      if (ended || sessionId !== this.speechSessionId) return;
      ended = true;
      if (this.speechFallbackTimer) {
        clearTimeout(this.speechFallbackTimer);
        this.speechFallbackTimer = null;
      }
      if (this.currentUtterance === utterance) {
        this.currentUtterance = null;
      }
      if (onEnd) {
        if (delayMs > 0) {
          this.speechEndDelayTimer = setTimeout(() => {
            if (sessionId === this.speechSessionId) {
              onEnd();
            }
          }, delayMs);
        } else {
          onEnd();
        }
      }
    };

    utterance.onstart = () => {
      if (sessionId !== this.speechSessionId) return;
      started = true;
    };
    utterance.onend = () => done(350);
    utterance.onerror = () => done(150);

    // Only trigger fallback if browser truly failed to start speaking AND is not speaking/pending
    const scheduleFallbackCheck = () => {
      this.speechFallbackTimer = setTimeout(() => {
        if (ended || sessionId !== this.speechSessionId) return;
        if (this.synth && (this.synth.speaking || this.synth.pending)) {
          // Speech is actively playing; re-check until it finishes
          scheduleFallbackCheck();
          return;
        }
        if (!started) {
          done(0);
        }
      }, 1500);
    };
    scheduleFallbackCheck();

    this.synth.speak(utterance);
  }

  public stopSpeaking(): void {
    this.speechSessionId++;
    if (this.speechFallbackTimer) {
      clearTimeout(this.speechFallbackTimer);
      this.speechFallbackTimer = null;
    }
    if (this.speechEndDelayTimer) {
      clearTimeout(this.speechEndDelayTimer);
      this.speechEndDelayTimer = null;
    }
    if (this.currentUtterance) {
      this.currentUtterance.onstart = null;
      this.currentUtterance.onend = null;
      this.currentUtterance.onerror = null;
      this.currentUtterance = null;
    }
    if (this.synth) {
      this.synth.cancel();
    }
  }
}

export const speechService = new SpeechService();
