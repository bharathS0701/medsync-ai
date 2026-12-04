import React, { useState, useEffect, useRef } from 'react';
import {
  Mic, Sparkles, Copy, Check, Activity, ShieldAlert,
  ArrowRight, Play, Square, Send, RotateCcw, Key
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { StructuredClinicalFields, RedFlagAlert } from '../../types';

export type VCMState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface VoiceConsultationVCMProps {
  onClose?: () => void;
  onProceedToSummary?: () => void;
}

export const VoiceConsultationVCM: React.FC<VoiceConsultationVCMProps> = ({
  onProceedToSummary
}) => {
  const { language, t } = useLanguage();
  const { mode, isAyush } = useMode();
  const { patient, setPatientStep, activeEncounterId, setActiveEncounterId } = useAuth();

  const [vcmState, setVcmState] = useState<VCMState>('idle');
  const [statusTitle, setStatusTitle] = useState(() => t('vcm_ready'));
  const [statusSubtitle, setStatusSubtitle] = useState(() => t('vcm_ready_sub'));

  const [messages, setMessages] = useState<Array<{ sender: 'ai' | 'patient'; text: string; time: string }>>([]);
  const [clinicalState, setClinicalState] = useState<StructuredClinicalFields>({
    associatedSymptoms: [],
    pastMedicalHistory: [],
    pastSurgicalHistory: [],
    medications: [],
    allergies: []
  });
  const [quickOptions, setQuickOptions] = useState<string[]>([]);
  const [turnCount, setTurnCount] = useState(0);
  const [sessionActive, setSessionActive] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [redFlag, setRedFlag] = useState<RedFlagAlert>({ triggered: false, severity: 'NORMAL', keywordsFound: [] });
  const [autoMicOn, setAutoMicOn] = useState(true);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [typedInput, setTypedInput] = useState('');
  const [geminiConnected, setGeminiConnected] = useState<boolean | null>(null);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [keyStatusMsg, setKeyStatusMsg] = useState<string | null>(null);

  // Refs to prevent stale closures inside Web Speech callbacks
  const recognitionRef = useRef<any>(null);
  const sessionActiveRef = useRef(false);
  const isCompleteRef = useRef(false);
  const autoMicOnRef = useRef(true);
  const isSpeakingRef = useRef(false);
  const isListeningRef = useRef(false);
  const isThinkingRef = useRef(false);
  const speechTokenRef = useRef(0);
  const modeRef = useRef(mode);
  const languageRef = useRef(language);
  const patientIdRef = useRef(patient?.patientId || 'P1045');
  const encounterIdRef = useRef(activeEncounterId || `ENC-VCM-${patient?.patientId || 'P1045'}-${Date.now()}`);
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => { autoMicOnRef.current = autoMicOn; }, [autoMicOn]);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { languageRef.current = language; }, [language]);
  useEffect(() => { patientIdRef.current = patient?.patientId || 'P1045'; }, [patient]);

  useEffect(() => {
    api.checkAiHealth()
      .then((res) => setGeminiConnected(res.gemini === 'connected'))
      .catch(() => setGeminiConnected(false));
  }, []);

  // Keep recognition language synced and reset idle prompts on language change
  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = language === 'hi' ? 'hi-IN' : language === 'ta' ? 'ta-IN' : 'en-IN';
    }
    if (!sessionActiveRef.current) {
      setStatusTitle(t('vcm_ready'));
      setStatusSubtitle(t('vcm_ready_sub'));
    }
  }, [language]);

  // Initialize Speech Recognition ONCE and clean up ONLY on component unmount
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recog = new SpeechRecognition();
      recog.continuous = false;
      recog.interimResults = false;
      recog.maxAlternatives = 1;
      recog.lang = languageRef.current === 'hi' ? 'hi-IN' : languageRef.current === 'ta' ? 'ta-IN' : 'en-IN';

      recog.onstart = () => {
        isListeningRef.current = true;
        setVcmState('listening');
        setStatusTitle('Listening...');
        setStatusSubtitle('Speak naturally into your microphone.');
      };

      recog.onresult = (event: any) => {
        isListeningRef.current = false;
        const transcript = event.results?.[0]?.[0]?.transcript?.trim() || '';
        if (transcript.length > 0) {
          handlePatientUtterance(transcript);
        }
      };

      recog.onerror = (event: any) => {
        isListeningRef.current = false;
        if (event.error === 'no-speech') {
          if (sessionActiveRef.current && !isSpeakingRef.current && !isThinkingRef.current && !isCompleteRef.current) {
            setStatusTitle('Listening...');
            setStatusSubtitle("Didn't catch that — go ahead whenever you're ready.");
            setTimeout(() => safeStartMic(), 250);
          }
          return;
        }
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVcmState('idle');
          setStatusTitle('Microphone Blocked');
          setStatusSubtitle('Please allow microphone access or type your reply below.');
          return;
        }
        if (event.error !== 'aborted') {
          console.warn('Speech recognition error:', event.error);
        }
      };

      recog.onend = () => {
        isListeningRef.current = false;
        if (sessionActiveRef.current && !isSpeakingRef.current && !isThinkingRef.current && !isCompleteRef.current) {
          setVcmState('idle');
          setStatusTitle('Tap Mic or Type Reply');
          setStatusSubtitle('Click "Speak Now" or the orb if the mic paused.');
        }
      };

      recognitionRef.current = recog;
    }

    return () => {
      speechTokenRef.current++;
      sessionActiveRef.current = false;
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
      }
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, vcmState]);

  const safeStartMic = () => {
    if (!recognitionRef.current) {
      setVcmState('idle');
      setStatusTitle('Voice Input Unsupported');
      setStatusSubtitle('Use Chrome/Edge for voice or type your message below.');
      return;
    }
    if (isSpeakingRef.current || isThinkingRef.current || isListeningRef.current || !sessionActiveRef.current || isCompleteRef.current) {
      return;
    }
    try {
      recognitionRef.current.lang = languageRef.current === 'hi' ? 'hi-IN' : languageRef.current === 'ta' ? 'ta-IN' : 'en-IN';
      recognitionRef.current.start();
    } catch {
      // Ignore InvalidStateError if already starting
    }
  };

  const safeStopMic = () => {
    if (!recognitionRef.current) return;
    isListeningRef.current = false;
    try {
      recognitionRef.current.stop();
    } catch {}
  };

  const speakAIQuestion = (text: string, onSpeechEnd?: () => void) => {
    const token = ++speechTokenRef.current;
    isSpeakingRef.current = true;
    safeStopMic();
    setVcmState('speaking');
    setStatusTitle('Assistant Speaking');
    setStatusSubtitle(text);

    const finishSpeaking = () => {
      if (token !== speechTokenRef.current) return;
      isSpeakingRef.current = false;
      if (onSpeechEnd) onSpeechEnd();

      if (autoMicOnRef.current && sessionActiveRef.current && !isCompleteRef.current) {
        setTimeout(() => {
          if (token === speechTokenRef.current) {
            safeStartMic();
          }
        }, 400);
      } else if (!isCompleteRef.current) {
        setVcmState('idle');
        setStatusTitle('Ready');
        setStatusSubtitle('Tap "Speak Now" or type your response below.');
      }
    };

    if (!('speechSynthesis' in window)) {
      setTimeout(finishSpeaking, 500);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.98;
    utterance.pitch = 1.0;
    utterance.lang = languageRef.current === 'hi' ? 'hi-IN' : languageRef.current === 'ta' ? 'ta-IN' : 'en-IN';

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = languageRef.current === 'hi' ? 'hi' : languageRef.current === 'ta' ? 'ta' : 'en';
    const selectedVoice = voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) || voices[0];
    if (selectedVoice) utterance.voice = selectedVoice;

    utterance.onend = finishSpeaking;
    utterance.onerror = finishSpeaking;

    window.speechSynthesis.speak(utterance);
  };

  const handlePatientUtterance = async (transcript: string) => {
    const clean = transcript.trim();
    if (!clean || isThinkingRef.current) return;

    if (!sessionActiveRef.current) {
      sessionActiveRef.current = true;
      setSessionActive(true);
    }

    safeStopMic();
    isThinkingRef.current = true;
    setVcmState('thinking');
    setStatusTitle('Thinking & Extracting...');
    setStatusSubtitle(`Understanding: "${clean}"`);

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [...prev, { sender: 'patient', text: clean, time: timeStr }]);
    setTurnCount((prev) => prev + 1);
    setQuickOptions([]);

    try {
      const resp = await api.sendConversationMessage(
        encounterIdRef.current,
        clean,
        modeRef.current,
        languageRef.current,
        patientIdRef.current
      );

      isThinkingRef.current = false;

      if (resp.clinical_state) {
        setClinicalState(resp.clinical_state);
      }

      if (resp.status === 'RED_FLAG') {
        isCompleteRef.current = true;
        setRedFlag({
          triggered: true,
          severity: 'EMERGENCY',
          keywordsFound: resp.red_flags || [],
          actionRequired: 'Potential emergency detected. Routine intake halted — alert triage staff immediately.'
        });
        const alertLine = resp.question || 'A potential emergency symptom was noted. Please alert hospital triage staff immediately.';
        setMessages((prev) => [...prev, { sender: 'ai', text: alertLine, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
        speakAIQuestion(alertLine, () => {
          setVcmState('idle');
          setStatusTitle('Safety Alert Triggered');
          setStatusSubtitle('Please alert healthcare triage staff immediately.');
        });
        return;
      }

      if (resp.quick_options) {
        setQuickOptions(resp.quick_options);
      }

      if (resp.status === 'COMPLETE' || !resp.question) {
        isCompleteRef.current = true;
        setIsComplete(true);
        const closing =
          languageRef.current === 'ta'
            ? (isAyush
                ? 'நன்றி! உங்கள் ஆயுஷ் மருத்துவ விவரங்கள் மருத்துவரின் பார்வைக்காகத் தொகுக்கப்பட்டுள்ளன.'
                : 'நன்றி! உங்கள் ஆலோசனைக்கு முந்தைய மருத்துவச் சுருக்கம் மருத்துவருக்காகத் தயார் செய்யப்பட்டுள்ளது.')
            : languageRef.current === 'hi'
            ? (isAyush
                ? 'धन्यवाद! आपका आयुष क्लिनिकल विवरण डॉक्टर के लिए तैयार कर दिया गया है।'
                : 'धन्यवाद! आपका परामर्श-पूर्व क्लिनिकल सारांश डॉक्टर के लिए तैयार कर दिया गया है।')
            : isAyush
            ? 'Thank you. Your AYUSH clinical intake details have been collected and structured for your physician.'
            : 'Thank you for sharing that information. Your pre-consultation clinical summary is now prepared for your doctor.';

        setMessages((prev) => [...prev, { sender: 'ai', text: closing, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
        speakAIQuestion(closing, () => {
          setVcmState('idle');
          setStatusTitle(t('intake_complete_title'));
          setStatusSubtitle(t('intake_complete_desc'));
        });
      } else {
        setMessages((prev) => [...prev, { sender: 'ai', text: resp.question, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
        speakAIQuestion(resp.question);
      }
    } catch (err) {
      isThinkingRef.current = false;
      console.error('VCM turn error:', err);
      const fallback =
        languageRef.current === 'ta'
          ? 'தயவுசெய்து உங்கள் அறிகுறியை மீண்டும் தெளிவாகக் கூறவும்.'
          : languageRef.current === 'hi'
          ? 'कृपया अपना लक्षण दोबारा स्पष्ट बताएं।'
          : 'Could you please repeat or clarify that symptom for me?';
      setMessages((prev) => [...prev, { sender: 'ai', text: fallback, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
      speakAIQuestion(fallback);
    }
  };

  const handleStartConsultation = async () => {
    window.speechSynthesis?.cancel();
    safeStopMic();

    const freshId = `ENC-VCM-${patientIdRef.current}-${Date.now()}`;
    encounterIdRef.current = freshId;
    setActiveEncounterId(freshId);

    // Ensure clean slate in backend
    api.resetConversation(freshId, patientIdRef.current).catch(() => {});

    sessionActiveRef.current = true;
    isCompleteRef.current = false;
    isSpeakingRef.current = false;
    isListeningRef.current = false;
    isThinkingRef.current = false;

    setSessionActive(true);
    setIsComplete(false);
    setRedFlag({ triggered: false, severity: 'NORMAL', keywordsFound: [] });
    setClinicalState({
      associatedSymptoms: [],
      pastMedicalHistory: [],
      pastSurgicalHistory: [],
      medications: [],
      allergies: []
    });
    const initOpts =
      language === 'ta'
        ? ['எனக்கு 2 நாட்களாக கால் வலி உள்ளது', 'எனக்கு 3 நாட்களாக வயிற்று வலி உள்ளது', 'எனக்கு நேற்று முதல் தலைவலி உள்ளது', 'எனக்கு நேற்று முதல் காய்ச்சல் உள்ளது', 'எனக்கு முதுகு வலி உள்ளது']
        : language === 'hi'
        ? ['मुझे 2 दिनों से पैर में दर्द है', 'मुझे 3 दिनों से पेट में दर्द है', 'मुझे कल से सिरदर्द है', 'मुझे कल से बुखार है', 'मुझे कमर में दर्द है']
        : ['Leg / Knee Pain', 'Stomach Pain', 'Headache', 'Fever', 'Back Pain'];
    setQuickOptions(initOpts);
    setTurnCount(0);

    const welcome =
      language === 'ta'
        ? (isAyush
            ? 'வணக்கம்! நான் உங்கள் ஆயுஷ் மருத்துவ உதவியாளர். இன்று எந்த உடல்நலப் பிரச்சனைக்கு ஆலோசனை பெற விரும்புகிறீர்கள்?'
            : 'வணக்கம்! நான் மெட்கியோஸ்க் மருத்துவ உதவியாளர். இன்று மருத்துவமனைக்கு வந்ததற்கான முக்கிய அறிகுறி என்ன என்பதைத் தெரிவிக்கவும்.')
        : language === 'hi'
        ? (isAyush
            ? 'नमस्ते! मैं आपका आयुष एआई सहायक हूँ। आज आप किस स्वास्थ्य समस्या के लिए परामर्श लेना चाहते हैं?'
            : 'नमस्ते! मैं मेडिकिओस्क क्लिनिकल सहायक हूँ। आज आपको मुख्य रूप से क्या स्वास्थ्य समस्या है?')
        : isAyush
        ? 'Namaste! I am your AYUSH AI intake assistant. What symptoms or health concern would you like to evaluate today?'
        : 'Hello, I am MediKiosk AI clinical intake assistant. What main symptom or health concern brought you to the hospital today?';

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages([{ sender: 'ai', text: welcome, time: timeStr }]);

    speakAIQuestion(welcome);
  };

  const handleEndConsultation = () => {
    speechTokenRef.current++;
    window.speechSynthesis?.cancel();
    safeStopMic();
    sessionActiveRef.current = false;
    isSpeakingRef.current = false;
    isListeningRef.current = false;
    isThinkingRef.current = false;
    setSessionActive(false);
    setVcmState('idle');
    setStatusTitle('Consultation Paused');
    setStatusSubtitle('You can restart anytime or review your visit summary.');
  };

  const handleSaveGeminiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;
    setKeyStatusMsg('Connecting Gemini...');
    try {
      const res = await api.configureAiKey(apiKeyInput.trim());
      setGeminiConnected(res.gemini === 'connected');
      setKeyStatusMsg(`Connected (${res.model})`);
      setApiKeyInput('');
      setTimeout(() => {
        setShowKeyInput(false);
        setKeyStatusMsg(null);
      }, 1200);
    } catch (err: any) {
      setKeyStatusMsg(err.message || 'Invalid key');
    }
  };

  const handleCopySummary = () => {
    const summaryText = `
MEDIKIOSK CLINICAL INTAKE SUMMARY
Patient: ${patient?.name || 'Ramesh Kumar'} (ID: ${patient?.patientId || 'P1045'})
Chief Complaint: ${clinicalState.chiefComplaint || 'N/A'}
Duration: ${clinicalState.duration || 'N/A'}
Location: ${clinicalState.location || 'N/A'}
Severity: ${clinicalState.severity || 'N/A'}
Associated Symptoms: ${clinicalState.associatedSymptoms?.join(', ') || 'None'}
Aggravating Factors: ${Array.isArray(clinicalState.aggravatingFactors) ? clinicalState.aggravatingFactors.join(', ') : clinicalState.aggravatingFactors || 'None'}
    `.trim();

    navigator.clipboard.writeText(summaryText);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  return (
    <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden p-3.5 sm:p-6 transition-colors">

      {/* LEFT COLUMN: VCM Animated Neural Stage (7 cols) */}
      <div className="lg:col-span-7 bg-gradient-to-b from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800/80 p-4 sm:p-6 flex flex-col justify-between items-center relative min-h-[380px] lg:min-h-[540px] shadow-inner transition-colors">

        {/* Top Header Pill */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <div className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full shrink-0 ${sessionActive ? 'bg-emerald-500 dark:bg-emerald-400 animate-ping' : 'bg-slate-400 dark:bg-slate-600'}`} />
            <span className="font-mono text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider">
              {sessionActive ? (isAyush ? '🌿 AYUSH Voice Active' : '🩺 Allopathy Voice Active') : 'Ready for Voice Intake'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Gemini LLM Status / Key Configurator */}
            <button
              type="button"
              onClick={() => setShowKeyInput(!showKeyInput)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all flex items-center space-x-1 whitespace-nowrap ${
                geminiConnected
                  ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                  : 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800/70 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50'
              }`}
              title="Configure Google Gemini API Key on Backend"
            >
              <Key className="w-3 h-3 shrink-0" />
              <span>{geminiConnected ? 'Gemini LLM Live' : 'Clinical NLP (Add Key)'}</span>
            </button>

            {/* Auto Mic Toggle */}
            <button
              type="button"
              onClick={() => setAutoMicOn(!autoMicOn)}
              className={`px-2.5 sm:px-3 py-1 rounded-xl text-[11px] font-bold border transition-all flex items-center space-x-1 whitespace-nowrap ${
                autoMicOn
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
              }`}
              title="Automatically turn ON microphone after assistant finishes speaking"
            >
              <Mic className="w-3.5 h-3.5 shrink-0" />
              <span>Auto-Mic: {autoMicOn ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        {/* Optional Backend Gemini Key Popover */}
        {showKeyInput && (
          <form onSubmit={handleSaveGeminiKey} className="w-full mt-3 p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shadow-sm">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Paste Google Gemini API Key (saved on backend only)..."
              className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 sm:py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-teal-500"
            />
            <button
              type="submit"
              className="w-full sm:w-auto px-4 py-2 sm:py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs shrink-0"
            >
              Save
            </button>
            {keyStatusMsg && <span className="text-[11px] text-teal-700 dark:text-teal-300">{keyStatusMsg}</span>}
          </form>
        )}

        {/* Emergency Alert Banner inside Stage */}
        {redFlag.triggered && (
          <div className="w-full mt-3 p-3.5 bg-red-50 dark:bg-red-950/90 border border-red-300 dark:border-red-600 rounded-2xl flex items-start space-x-3 text-red-900 dark:text-red-100">
            <ShieldAlert className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <div className="font-black uppercase tracking-wider text-red-700 dark:text-red-300">EMERGENCY SAFETY ALERT</div>
              <p>{redFlag.actionRequired}</p>
              {redFlag.keywordsFound.length > 0 && (
                <p className="text-red-700 dark:text-red-300 font-mono text-[11px]">{redFlag.keywordsFound.join(' • ')}</p>
              )}
            </div>
          </div>
        )}

        {/* Center Neural Orb with Pulsing Wave Rings */}
        <div className="relative my-auto py-4 flex items-center justify-center">
          <div className={`absolute w-56 h-56 rounded-full border border-teal-500/20 transition-all duration-700 ${
            vcmState === 'listening' ? 'scale-110 opacity-60 border-teal-400 animate-ping' : 'opacity-0'
          }`} />
          <div className={`absolute w-44 h-44 rounded-full border border-teal-400/40 transition-all duration-700 ${
            vcmState === 'listening' ? 'scale-105 opacity-80 animate-pulse' : 'opacity-0'
          }`} />

          <div
            onClick={sessionActive ? (vcmState === 'listening' ? safeStopMic : safeStartMic) : handleStartConsultation}
            className={`w-32 h-32 rounded-full flex items-center justify-center cursor-pointer shadow-2xl transition-all duration-500 transform active:scale-95 relative z-10 ${
              vcmState === 'listening'
                ? 'bg-gradient-to-br from-teal-400 to-emerald-600 shadow-teal-500/40 scale-105 ring-4 ring-teal-400/30'
                : vcmState === 'thinking'
                ? 'bg-gradient-to-br from-amber-400 to-amber-600 shadow-amber-500/40 animate-spin [animation-duration:3s]'
                : vcmState === 'speaking'
                ? 'bg-gradient-to-br from-teal-300 to-cyan-600 shadow-cyan-500/50 scale-110 animate-pulse'
                : 'bg-gradient-to-br from-teal-500 to-teal-700 dark:from-teal-500 dark:to-slate-800 shadow-teal-500/30 dark:shadow-teal-900/40 hover:scale-105'
            }`}
          >
            <Mic className={`w-12 h-12 ${vcmState === 'thinking' ? 'text-amber-950' : 'text-white dark:text-slate-950'}`} />
          </div>
        </div>

        {/* Status Callout */}
        <div className="text-center max-w-md space-y-1.5 my-2">
          <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-wide">{statusTitle}</h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 font-mono leading-relaxed">{statusSubtitle}</p>
        </div>

        {/* Quick Option Touch Chips */}
        {quickOptions.length > 0 && sessionActive && !isComplete && !redFlag.triggered && (
          <div className="w-full flex flex-wrap items-center justify-center gap-1.5 py-2">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider w-full text-center block mb-0.5">
              {t('or_choose_touch')}
            </span>
            {quickOptions.map((opt, oIdx) => (
              <button
                key={oIdx}
                type="button"
                onClick={() => handlePatientUtterance(opt)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-800/90 hover:bg-teal-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-teal-700 dark:text-teal-300 transition-all shadow-xs"
              >
                {opt}
              </button>
            ))}
          </div>
        )}

        {/* Session Action Controls */}
        <div className="w-full flex flex-wrap items-center justify-center gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800/80">
          {!sessionActive ? (
            <button
              type="button"
              onClick={handleStartConsultation}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-400 hover:to-teal-500 text-white dark:text-slate-950 font-black text-sm flex items-center space-x-2 shadow-lg shadow-teal-500/20 dark:shadow-teal-950/50 transition-all transform active:scale-95"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{t('vcm_start_btn')}</span>
            </button>
          ) : (
            <>
              {!isComplete && !redFlag.triggered && (
                <button
                  type="button"
                  onClick={vcmState === 'listening' ? safeStopMic : safeStartMic}
                  className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white font-bold text-xs flex items-center space-x-1.5"
                >
                  <Mic className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>{vcmState === 'listening' ? t('vcm_pause_mic') : t('vcm_speak_now')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleStartConsultation}
                className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center space-x-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('vcm_restart')}</span>
              </button>

              <button
                type="button"
                onClick={handleEndConsultation}
                className="px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/60 border border-red-200 dark:border-red-800/60 text-red-700 dark:text-red-300 font-bold text-xs flex items-center space-x-1.5"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>{t('vcm_end')}</span>
              </button>
            </>
          )}

          {(isComplete || turnCount >= 2) && (
            <button
              type="button"
              onClick={() => {
                if (onProceedToSummary) onProceedToSummary();
                else setPatientStep('summary');
              }}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white dark:text-slate-950 font-black text-xs flex items-center space-x-1.5 shadow-md"
            >
              <span>{t('view_summary_btn')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: Real-Time Dialogue Log, Text Fallback & Structured Summary (5 cols) */}
      <div className="lg:col-span-5 flex flex-col justify-between bg-slate-50 dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800/80 p-5 space-y-4 transition-colors">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <Activity className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <h4 className="font-black text-sm text-slate-900 dark:text-white">{t('vcm_transcript_title')}</h4>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{turnCount} {t('vcm_turns')}</span>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto space-y-3 max-h-[260px] min-h-[180px] pr-1">
          {messages.length === 0 ? (
            <div className="text-center py-10 text-slate-500 font-mono text-xs">
              {t('vcm_empty_transcript')}
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-2xl text-xs leading-relaxed ${
                  m.sender === 'ai'
                    ? 'bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 mr-4 rounded-tl-xs'
                    : 'bg-teal-50 dark:bg-teal-950/70 border border-teal-200 dark:border-teal-800/50 text-teal-950 dark:text-teal-100 ml-4 rounded-tr-xs'
                }`}
              >
                <div className="flex items-center justify-between mb-1 text-[10px] font-mono font-bold">
                  <span className={m.sender === 'ai' ? 'text-teal-700 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'}>
                    {m.sender === 'ai' ? 'MediKiosk AI' : 'Patient'}
                  </span>
                  <span className="text-slate-400 dark:text-slate-500">{m.time}</span>
                </div>
                <p>{m.text}</p>
              </div>
            ))
          )}
          <div ref={logEndRef} />
        </div>

        {/* Text Reply Input Fallback */}
        {!isComplete && !redFlag.triggered && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!typedInput.trim()) return;
              const val = typedInput.trim();
              setTypedInput('');
              handlePatientUtterance(val);
            }}
            className="flex items-center space-x-2"
          >
            <input
              type="text"
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder={t('vcm_type_fallback')}
              className="flex-1 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-teal-500 dark:focus:border-teal-400"
            />
            <button
              type="submit"
              disabled={!typedInput.trim()}
              className="p-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-white dark:text-slate-950 disabled:opacity-40"
              title={t('send_btn')}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* Structured Visit Summary Card */}
        <div className="p-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-black text-teal-700 dark:text-teal-400 uppercase tracking-wider">
              {t('vcm_visit_summary')}
            </span>
            <button
              type="button"
              onClick={handleCopySummary}
              className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center space-x-1"
            >
              {copiedSummary ? <Check className="w-3 h-3 text-emerald-500 dark:text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedSummary ? '✓' : 'Copy'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            <div className="p-2 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 block text-[9px]">{t('vcm_main_problem')}</span>
              <span className="text-slate-900 dark:text-slate-200 font-bold">{clinicalState.chiefComplaint || t('pending_label')}</span>
            </div>
            <div className="p-2 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 block text-[9px]">{t('duration_label')}</span>
              <span className="text-slate-900 dark:text-slate-200 font-bold">{clinicalState.duration || t('pending_label')}</span>
            </div>
            <div className="p-2 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 block text-[9px]">{t('location_character_label')}</span>
              <span className="text-slate-900 dark:text-slate-200 font-bold">{clinicalState.location || t('pending_label')}</span>
            </div>
            <div className="p-2 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 block text-[9px]">{t('pain_level')}</span>
              <span className="text-slate-900 dark:text-slate-200 font-bold">{clinicalState.severity || t('pending_label')}</span>
            </div>
          </div>
        </div>

        <p className="text-[10px] text-slate-500 font-mono leading-tight flex items-center space-x-1">
          <Sparkles className="w-3 h-3 text-teal-600 dark:text-teal-500 shrink-0" />
          <span>{t('intake_safety_disclaimer')}</span>
        </p>
      </div>
    </div>
  );
};
