import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, User, Send, Volume2, VolumeX, Sparkles, ArrowRight, 
  RotateCcw, CheckCircle2, Copy, Check, MessageSquare, 
  FileText, Activity, HeartPulse, ChevronRight, HelpCircle, Waves,
  Stethoscope, Leaf, Paperclip, Mic, Key
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';
import { useAuth } from '../../context/AuthContext';
import { VoiceInput } from './VoiceInput';
import { TouchChoice } from './TouchChoice';
import { AlertBanner } from '../common/AlertBanner';
import { speechService } from '../../services/speechService';
import { api } from '../../services/api';
import { ChatMessage, TouchOption, RedFlagAlert, StructuredClinicalFields } from '../../types';
import { VoiceConsultationVCM } from '../voice/VoiceConsultationVCM';

export const AIConversation: React.FC = () => {
  const { t, language } = useLanguage();
  const { mode, setMode, themeClasses, isAyush } = useMode();
  const { patient, setPatientStep, activeEncounterId, setActiveEncounterId } = useAuth();

  const [viewMode, setViewMode] = useState<'interactive' | 'vcm'>('interactive');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [progress, setProgress] = useState(10);
  const [currentTouchOptions, setCurrentTouchOptions] = useState<TouchOption[]>([]);
  const [redFlag, setRedFlag] = useState<RedFlagAlert>({ triggered: false, severity: 'NORMAL', keywordsFound: [] });
  const [activeSpeechId, setActiveSpeechId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showLiveSummary, setShowLiveSummary] = useState(true);
  
  // Auto speak questions & optional auto-mic after AI speaks
  const [autoSpeakAI, setAutoSpeakAI] = useState(true);
  const [autoMicAfterSpeak] = useState(true);
  const [autoStartMicSignal, setAutoStartMicSignal] = useState(0);
  const [geminiConnected, setGeminiConnected] = useState<boolean | null>(null);
  const [geminiModel, setGeminiModel] = useState<string>('gemini-2.5-flash');
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [geminiKeyMsg, setGeminiKeyMsg] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState(false);
  const encounterIdRef = useRef<string>(activeEncounterId || `ENC-${patient?.patientId || 'P1045'}-${Date.now()}`);

  useEffect(() => {
    api.checkAiHealth()
      .then((res) => {
        setGeminiConnected(res.gemini === 'connected');
        if (res.model) setGeminiModel(res.model);
      })
      .catch(() => setGeminiConnected(false));
  }, []);

  const handleConnectGemini = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!geminiKeyInput.trim() || savingKey) return;
    setSavingKey(true);
    setGeminiKeyMsg('Verifying key with Google Gemini...');
    try {
      const res = await api.configureAiKey(geminiKeyInput.trim());
      setGeminiConnected(res.gemini === 'connected');
      if (res.model) setGeminiModel(res.model);
      setGeminiKeyMsg(`Connected to ${res.model}!`);
      setGeminiKeyInput('');
      setTimeout(() => {
        setShowKeyForm(false);
        setGeminiKeyMsg(null);
      }, 1500);
    } catch (err: any) {
      setGeminiKeyMsg(err.message || 'Key verification failed');
    } finally {
      setSavingKey(false);
    }
  };

  const [extractedFields, setExtractedFields] = useState<StructuredClinicalFields>({
    associatedSymptoms: [],
    pastMedicalHistory: [],
    pastSurgicalHistory: [],
    medications: [],
    allergies: []
  });

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Dynamic contextual suggestions in the active language based on the actual current complaint
  const getDynamicSuggestions = (): string[] => {
    if (isAyush) {
      if (language === 'ta') {
        return [
          "எனக்கு பசி குறைவாகவும் செரிமானம் மெதுவாகவும் உள்ளது (மந்தாக்னி)",
          "உடல் சூடு, நெஞ்செரிச்சல் மற்றும் வியர்வை அதிகம் உள்ளது (பித்தம்)",
          "மூட்டுகளில் விறைப்பு மற்றும் வறட்சி உள்ளது (வாதம்)",
          "மலச்சிக்கல் மற்றும் கடினமான மலம் உள்ளது"
        ];
      }
      if (language === 'hi') {
        return [
          "मेरी पाचन शक्ति कमजोर और भूख कम है (मंदाग्नि)",
          "शरीर में गर्मी, एसिडिटी और अधिक पसीना आता है (पित्त)",
          "जोड़ों में अकड़न और रूखापन है (वात)",
          "कब्ज की समस्या रहती है (क्रूर कोष्ठ)"
        ];
      }
      return [
        "I have weak digestion and sluggish appetite (Mandagni)",
        "I feel excess body heat, acidity, and sweating (Pitta)",
        "I have joint stiffness and dryness (Vata)",
        "My bowel movements are hard and irregular (Krura Koshtha)"
      ];
    }

    const chief = (extractedFields.chiefComplaint || '').toLowerCase();

    if (chief.includes('leg') || chief.includes('knee') || chief.includes('calf') || chief.includes('ankle') || chief.includes('foot') || chief.includes('கால்') || chief.includes('முழங்கால்')) {
      if (language === 'ta') {
        return ["முழங்காலைச் சுற்றி வலி உள்ளது", "விழுந்த பிறகே வலி தொடங்கியது", "காலில் வீக்கம் உள்ளது", "நடக்கும்போது வலி அதிகமாகிறது"];
      }
      if (language === 'hi') {
        return ["घुटने के आसपास दर्द है", "गिरने के बाद दर्द शुरू हुआ", "सूजन दिखाई दे रही है", "वजन डालने पर दर्द होता है"];
      }
      return [
        "I have pain around my knee",
        "It started after a fall or injury",
        "There is visible swelling",
        "It hurts when I put weight on it"
      ];
    } else if (chief.includes('stomach') || chief.includes('abdomen') || chief.includes('belly') || chief.includes('வயிறு') || chief.includes('வயிற்ற')) {
      if (language === 'ta') {
        return ["சாப்பிட்ட பிறகு வலி அதிகமாகிறது", "குமட்டல் உள்ளது ஆனால் வாந்தி இல்லை", "மேல் வயிற்றில் எரிச்சல் போல் உள்ளது", "வெறும் வயிற்றில் வலி அதிகமாகிறது"];
      }
      if (language === 'hi') {
        return ["खाने के बाद दर्द बढ़ जाता है", "जी मिचला रहा है लेकिन उल्टी नहीं हुई", "ऊपरी पेट में जलन जैसा लगता है", "खाली पेट अधिक दर्द होता है"];
      }
      return [
        "It becomes worse after eating",
        "I feel nauseous but haven't vomited",
        "It feels like burning in my upper stomach",
        "It is worse on an empty stomach"
      ];
    } else if (chief.includes('head') || chief.includes('migraine') || chief.includes('தலை')) {
      if (language === 'ta') {
        return ["ஒரு பக்கத்தில் துடிக்கும் வலி உள்ளது", "அதிக வெளிச்சம் அல்லது சத்தத்தால் அதிகமாகிறது", "தலைவலியுடன் குமட்டலும் உள்ளது", "நெற்றியைச் சுற்றி இறுக்கமாக உள்ளது"];
      }
      if (language === 'hi') {
        return ["एक तरफ धड़कन जैसा दर्द है", "तेज रोशनी या शोर से बढ़ता है", "सिरदर्द के साथ जी मिचला रहा है", "माथे के चारों ओर जकड़न लगती है"];
      }
      return [
        "It is a throbbing pain on one side",
        "It gets worse with bright light or noise",
        "I have nausea along with the headache",
        "It feels like a tight band around my forehead"
      ];
    } else if (chief.includes('fever') || chief.includes('temperature') || chief.includes('காய்ச்சல்')) {
      if (language === 'ta') {
        return ["நேற்று முதல் குளிருடன் காய்ச்சல் உள்ளது", "பாராசிட்டமால் மாத்திரை எடுத்துக் கொண்டேன்", "உடல் வலி மற்றும் சோர்வும் உள்ளது", "தொண்டை வலி மற்றும் இருமல் உள்ளது"];
      }
      if (language === 'hi') {
        return ["कल से ठंड लगकर बुखार आ रहा है", "मैंने पैरासिटामोल 650mg ली थी", "बदन दर्द और थकान भी है", "गले में खराश और खांसी है"];
      }
      return [
        "I have fever with chills since yesterday",
        "I took Paracetamol 650mg which lowered it temporarily",
        "I also have body ache and fatigue",
        "I have a sore throat and cough"
      ];
    } else if (chief.includes('chest') || chief.includes('நெஞ்சு') || chief.includes('நெஞ்சில்')) {
      if (language === 'ta') {
        return ["நெஞ்சின் நடுப்பகுதியில் அழுத்தம் போல் உள்ளது", "படிக்கட்டு ஏறும்போது அதிகமாகிறது", "சிறிது மூச்சுத் திணறலும் உள்ளது", "இடது தோள்பட்டைக்கு வலி பரவுகிறது"];
      }
      if (language === 'hi') {
        return ["सीने के बीच में भारीपन लगता है", "सीढ़ियां चढ़ने पर बढ़ता है", "थोड़ी सांस फूल रही है", "बाएं कंधे तक दर्द जा रहा है"];
      }
      return [
        "It feels like heavy tightness in the center of my chest",
        "It gets worse when I climb stairs or walk fast",
        "I also feel slightly breathless",
        "It radiates to my left shoulder"
      ];
    } else if (chief.includes('back') || chief.includes('முதுகு') || chief.includes('இடுப்பு')) {
      if (language === 'ta') {
        return ["கீழ் முதுகில் மந்தமான வலி உள்ளது", "பளு தூக்கிய பிறகு வலி தொடங்கியது", "வலி காலுக்கு கீழே பரவுகிறது", "காலையில் எழுந்தவுடன் விறைப்பாக உள்ளது"];
      }
      if (language === 'hi') {
        return ["निचली कमर में मीठा दर्द है", "भारी सामान उठाने के बाद शुरू हुआ", "दर्द पैर की तरफ नीचे जाता है", "सुबह बहुत अकड़न महसूस होती है"];
      }
      return [
        "It is a dull ache in my lower back",
        "It started after lifting something heavy",
        "The pain shoots down to my leg",
        "It feels very stiff in the morning"
      ];
    }

    if (language === 'ta') {
      return [
        "எனக்கு 2 நாட்களாக கால் வலி உள்ளது",
        "எனக்கு 3 நாட்களாக வயிற்று வலி உள்ளது",
        "எனக்கு நேற்று முதல் தலைவலி உள்ளது",
        "நேற்று முதல் காய்ச்சல் உள்ளது"
      ];
    }
    if (language === 'hi') {
      return [
        "मुझे 2 दिनों से पैर में दर्द है",
        "मुझे 3 दिनों से पेट में दर्द है",
        "मुझे कल से सिरदर्द है",
        "कल से बुखार है और मैंने पैरासिटामोल ली है"
      ];
    }

    return [
      "I am having leg pain for 2 days",
      "I have stomach pain for three days",
      "I have a headache since yesterday",
      "I have fever since yesterday and I took paracetamol"
    ];
  };

  // Initialize intake session with clean slate
  useEffect(() => {
    let isCancelled = false;

    const initChat = async () => {
      const pId = patient?.patientId || 'P1045';
      const freshEncId = `ENC-${pId}-${Date.now()}`;
      encounterIdRef.current = freshEncId;
      setActiveEncounterId(freshEncId);

      setLoading(true);
      setCurrentStep(1);
      setIsComplete(false);
      setProgress(10);
      setRedFlag({ triggered: false, severity: 'NORMAL', keywordsFound: [] });
      setExtractedFields({
        associatedSymptoms: [],
        pastMedicalHistory: [],
        pastSurgicalHistory: [],
        medications: [],
        allergies: []
      });

      try {
        const initData = await api.getInitialQuestion(mode, language);
        if (isCancelled) return;

        const initialMsg: ChatMessage = {
          id: 'msg-init',
          sender: 'ai',
          text: initData.question,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          touchOptions: initData.touchOptions
        };
        setMessages([initialMsg]);
        setCurrentTouchOptions(initData.touchOptions || []);

        // Speak first question without auto-opening mic before user initiates voice input
        if (autoSpeakAI) {
          setActiveSpeechId('msg-init');
          speechService.speak(initData.question, language, () => {
            if (!isCancelled) {
              setActiveSpeechId((prev) => (prev === 'msg-init' ? null : prev));
            }
          });
        }
      } catch (e) {
        if (isCancelled) return;
        const welcome =
          language === 'ta'
            ? (mode === 'allopathy'
                ? "வணக்கம்! நான் மெட்கியோஸ்க் மருத்துவ உதவியாளர். இன்று என்ன முக்கிய காரணத்திற்காக மருத்துவமனைக்கு வந்துள்ளீர்கள்?"
                : "வணக்கம்! நான் உங்கள் ஆயுஷ் மருத்துவ உதவியாளர். இன்று என்ன உடல்நலப் பிரச்சனைக்கு ஆலோசனை பெற விரும்புகிறீர்கள்?")
            : language === 'hi'
            ? (mode === 'allopathy'
                ? "नमस्ते! मैं मेडिकिओस्क क्लिनिकल सहायक हूँ। आज आपको मुख्य रूप से क्या स्वास्थ्य समस्या है?"
                : "नमस्ते! मैं आपका आयुष क्लिनिकल सहायक हूँ। आज आप किस स्वास्थ्य समस्या के लिए परामर्श लेना चाहते हैं?")
            : mode === 'allopathy'
            ? "Hello! I am MediKiosk's AI clinical intake assistant. What main symptom or health concern brought you to the hospital today?"
            : "Namaste! I am your AYUSH clinical intake assistant. Please tell me what health complaint you would like to evaluate today.";
        setMessages([{
          id: 'msg-init',
          sender: 'ai',
          text: welcome,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }]);
        if (autoSpeakAI) {
          setActiveSpeechId('msg-init');
          speechService.speak(welcome, language, () => {
            if (!isCancelled) {
              setActiveSpeechId((prev) => (prev === 'msg-init' ? null : prev));
            }
          });
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    initChat();
    return () => {
      isCancelled = true;
      speechService.stopSpeaking();
      speechService.stopListening();
    };
  }, [mode, language]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSpeakText = (msgId: string, text: string, triggerMicOnEnd = false) => {
    if (activeSpeechId === msgId) {
      speechService.stopSpeaking();
      setActiveSpeechId(null);
    } else {
      setActiveSpeechId(msgId);
      speechService.speak(text, language, () => {
        setActiveSpeechId(null);
        if (triggerMicOnEnd && autoMicAfterSpeak) {
          setAutoStartMicSignal((s) => s + 1);
        }
      });
    }
  };

  const handleCopyText = (msgId: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(msgId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSendMessage = async (textToSend: string, inputType: 'voice' | 'touch' | 'text' = 'text') => {
    if (!textToSend.trim() || loading) return;

    speechService.stopSpeaking();
    setActiveSpeechId(null);

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'patient',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      inputType
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInputText('');
    setLoading(true);
    setCurrentTouchOptions([]);

    try {
      const response = await api.sendHistoryResponse({
        patientId: patient?.patientId || 'P1045',
        encounterId: encounterIdRef.current,
        mode,
        language,
        patientInput: textToSend,
        inputType,
        currentStep: currentStep + 1,
        conversationHistory: newHistory.map(m => ({ sender: m.sender, text: m.text })),
        existingFields: extractedFields
      });

      if (response.redFlag && response.redFlag.triggered) {
        setRedFlag(response.redFlag);
      }

      setExtractedFields(response.extractedFields);
      setProgress(response.progressPercentage || Math.min(progress + 20, 100));
      setCurrentStep(prev => prev + 1);

      const aiMsgId = `ai-${Date.now()}`;
      const aiMsg: ChatMessage = {
        id: aiMsgId,
        sender: 'ai',
        text: response.nextQuestion,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        touchOptions: response.touchOptions,
        redFlag: response.redFlag
      };

      setMessages(prev => [...prev, aiMsg]);
      setCurrentTouchOptions(response.touchOptions || []);

      if (response.aiProvider) {
        setGeminiConnected(response.aiProvider === 'gemini-live');
      }

      if (response.isComplete) {
        setIsComplete(true);
      }

      // Auto speak response if enabled, and auto-turn-on mic only if session is not complete or red-flagged
      if (autoSpeakAI) {
        const shouldAutoMic = !response.isComplete && !(response.redFlag && response.redFlag.triggered) && inputType === 'voice';
        handleSpeakText(aiMsgId, response.nextQuestion, shouldAutoMic);
      }
    } catch (err) {
      console.error("AI response error:", err);
      const fallbackMsgId = `ai-err-${Date.now()}`;
      const errText =
        language === 'ta'
          ? "AI சேவை தற்காலிகமாக கிடைக்கவில்லை. நீங்கள் தொடர்ந்து உரை உள்ளீட்டைப் பயன்படுத்தலாம்."
          : language === 'hi'
          ? "AI सेवा अस्थायी रूप से उपलब्ध नहीं है। आप टेक्स्ट के माध्यम से जारी रख सकते हैं।"
          : "AI service temporarily unavailable. You can continue using text input.";
      setMessages(prev => [...prev, {
        id: fallbackMsgId,
        sender: 'ai',
        text: errText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    speechService.stopSpeaking();
    speechService.stopListening();
    const pId = patient?.patientId || 'P1045';
    await api.resetHistory(pId, encounterIdRef.current);
    const freshEncId = `ENC-${pId}-${Date.now()}`;
    encounterIdRef.current = freshEncId;
    setActiveEncounterId(freshEncId);
    setMessages([]);
    setCurrentStep(1);
    setIsComplete(false);
    setProgress(10);
    setRedFlag({ triggered: false, severity: 'NORMAL', keywordsFound: [] });
    setExtractedFields({
      associatedSymptoms: [],
      pastMedicalHistory: [],
      pastSurgicalHistory: [],
      medications: [],
      allergies: []
    });
    
    const initData = await api.getInitialQuestion(mode, language);
    const resetMsg: ChatMessage = {
      id: 'msg-init-reset',
      sender: 'ai',
      text: initData.question,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      touchOptions: initData.touchOptions
    };
    setMessages([resetMsg]);
    setCurrentTouchOptions(initData.touchOptions || []);

    if (autoSpeakAI) {
      speechService.speak(initData.question, language);
    }
  };

  const formatChiefComplaint = (complaint?: string | null): string => {
    if (!complaint) return t('listening_patient');
    if (language === 'en') return complaint;
    const map: Record<string, { ta: string; hi: string }> = {
      'leg pain': { ta: 'கால் வலி', hi: 'पैर का दर्द' },
      'stomach pain': { ta: 'வயிற்று வலி', hi: 'पेट दर्द' },
      'headache': { ta: 'தலைவலி', hi: 'सिरदर्द' },
      'chest discomfort': { ta: 'நெஞ்சு அசௌகரியம்', hi: 'सीने में तकलीफ' },
      'fever': { ta: 'காய்ச்சல்', hi: 'बुखार' },
      'back pain': { ta: 'முதுகு வலி', hi: 'कमर दर्द' },
      'sore throat / cough': { ta: 'தொண்டை வலி / இருமல்', hi: 'गले में खराश / खांसी' },
      'dizziness': { ta: 'தலைசுற்றல்', hi: 'चक्कर आना' },
      'joint pain': { ta: 'மூட்டு வலி', hi: 'जोड़ों का दर्द' },
      'toothache': { ta: 'பல் வலி', hi: 'दांत दर्द' },
      'ear pain': { ta: 'காது வலி', hi: 'कान दर्द' },
      'eye pain': { ta: 'கண் வலி', hi: 'आंखों में दर्द' },
      'skin rash / itching': { ta: 'தோல் அரிப்பு / தடிப்பு', hi: 'त्वचा पर दाने / खुजली' },
      'vomiting / diarrhea': { ta: 'வாந்தி / வயிற்றுப்போக்கு', hi: 'उल्टी / दस्त' },
      'body pain': { ta: 'உடல் வலி', hi: 'बदन दर्द' },
    };
    const entry = map[complaint.toLowerCase()];
    if (entry) return language === 'ta' ? entry.ta : entry.hi;
    return complaint;
  };

  const dynamicSuggestions = getDynamicSuggestions();

  return (
    <div className="space-y-4">
      {/* Top Intake Interface Mode Selector & Gemini LLM Status */}
      <div className="max-w-5xl mx-auto space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center space-x-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              onClick={() => setViewMode('vcm')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-2 ${
                viewMode === 'vcm'
                  ? 'bg-teal-500 text-slate-950 shadow-md'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>{t('mode_voice_ai')}</span>
            </button>
            
            <button
              onClick={() => setViewMode('interactive')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-2 ${
                viewMode === 'interactive'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{t('mode_interactive_chat')}</span>
            </button>
          </div>

          <div className="flex items-center space-x-2 pr-1">
            <button
              type="button"
              onClick={() => setShowKeyForm(!showKeyForm)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center space-x-1.5 ${
                geminiConnected
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60'
              }`}
              title="Click to connect or update Google Gemini API key on backend"
            >
              <Key className="w-3.5 h-3.5" />
              <span>
                {geminiConnected
                  ? `${t('gemini_live_badge')} (${geminiModel})`
                  : t('connect_gemini_btn')}
              </span>
            </button>
          </div>
        </div>

        {showKeyForm && (
          <form
            onSubmit={handleConnectGemini}
            className="p-3 bg-white dark:bg-slate-900 rounded-2xl border border-amber-200 dark:border-amber-800 shadow-sm flex flex-col sm:flex-row items-center gap-2"
          >
            <input
              type="password"
              value={geminiKeyInput}
              onChange={(e) => setGeminiKeyInput(e.target.value)}
              placeholder="Paste your Google Gemini API Key (verified & saved on backend .env only)..."
              className="flex-1 w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={savingKey || !geminiKeyInput.trim()}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs disabled:opacity-50 shrink-0"
            >
              {savingKey ? 'Verifying...' : 'Verify & Connect Gemini'}
            </button>
            {geminiKeyMsg && (
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">{geminiKeyMsg}</span>
            )}
          </form>
        )}
      </div>

      {/* VIEW MODE 1: Voice AI Neural Mode */}
      {viewMode === 'vcm' ? (
        <VoiceConsultationVCM onProceedToSummary={() => setPatientStep('summary')} />
      ) : (
        /* VIEW MODE 2: Interactive Chat & Touch Mode */
        <div className="max-w-5xl mx-auto flex flex-col lg:flex-row gap-5 h-[calc(100vh-14rem)] min-h-[650px]">
      
      {/* Main Conversational Window */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden relative transition-colors">
        
        {/* Top Header: Status & Controls */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-slate-50 to-slate-100/90 dark:from-slate-800 dark:to-slate-900 shrink-0">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center space-x-3">
              <div className={`p-2.5 rounded-2xl text-white shadow-md relative ${isAyush ? 'bg-emerald-600' : 'bg-blue-600'}`}>
                <Bot className="w-5 h-5 animate-pulse" />
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 border-2 border-white dark:border-slate-900 rounded-full"></span>
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>{t('intake_title_card')}</span>
                    <Sparkles className="w-4 h-4 text-amber-500" />
                  </h3>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${themeClasses.badgeBg} ${themeClasses.badgeText}`}>
                    {isAyush ? `🌿 ${t('ayush_mode_badge')}` : `🩺 ${t('allopathy_mode_badge')}`}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  {isAyush ? t('ayush_sub_desc') : t('allopathy_sub_desc')}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              {/* Medicine Type Switcher on Header */}
              <div className="flex items-center p-1 bg-slate-200/80 dark:bg-slate-800 rounded-xl border border-slate-300/60 dark:border-slate-700">
                <button
                  onClick={() => setMode('allopathy')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center space-x-1 ${
                    !isAyush 
                      ? 'bg-blue-600 text-white shadow-xs' 
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                  title={t('mode_allopathy')}
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{t('allopathy_short')}</span>
                </button>
                <button
                  onClick={() => setMode('ayush')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center space-x-1 ${
                    isAyush 
                      ? 'bg-emerald-600 text-white shadow-xs' 
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                  title={t('mode_ayush')}
                >
                  <Leaf className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{t('ayush_short')}</span>
                </button>
              </div>

              {/* Toggle Live Summary Drawer */}
              <button
                onClick={() => setShowLiveSummary(!showLiveSummary)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center space-x-1.5 transition-all ${
                  showLiveSummary 
                    ? 'bg-blue-50 dark:bg-blue-950 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300' 
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                }`}
                title={t('live_notebook_title')}
              >
                <Activity className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('notebook_btn')}</span>
              </button>

              {/* Reset Session */}
              <button
                onClick={handleReset}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-xl transition-colors"
                title={t('vcm_restart')}
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              {isComplete && (
                <button
                  onClick={() => setPatientStep('documents')}
                  className={`px-3.5 py-1.5 rounded-xl text-white font-bold text-xs flex items-center space-x-1 shadow-md ${
                    isAyush ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  <span>{t('step_documents')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Dynamic Progress Bar */}
          <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 rounded-full ${themeClasses.progressFill}`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Emergency Alert Banner */}
        {redFlag.triggered && (
          <div className="p-3 shrink-0">
            <AlertBanner alert={redFlag} onDismiss={() => setRedFlag({ triggered: false, severity: 'NORMAL', keywordsFound: [] })} />
          </div>
        )}

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-gradient-to-b from-slate-50/40 to-white dark:from-slate-900/40 dark:to-slate-900">
          {messages.map((msg) => {
            const isAI = msg.sender === 'ai';
            const isSpeaking = activeSpeechId === msg.id;
            const isCopied = copiedId === msg.id;

            return (
              <div
                key={msg.id}
                className={`flex items-start space-x-3.5 ${isAI ? 'justify-start' : 'justify-end'} group`}
              >
                {isAI && (
                  <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 shadow-sm text-white ${
                    isAyush ? 'bg-emerald-600' : 'bg-blue-600'
                  }`}>
                    <Bot className="w-5 h-5" />
                  </div>
                )}

                <div className={`max-w-[88%] sm:max-w-[78%] rounded-3xl p-4 sm:p-5 shadow-sm transition-all ${
                  isAI
                    ? 'bg-slate-100/90 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/80 rounded-tl-xs'
                    : `${isAyush ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'} rounded-tr-xs shadow-md`
                }`}>
                  <div className="flex items-center justify-between space-x-2 mb-2 pb-1 border-b border-black/5 dark:border-white/5">
                    <div className="flex items-center space-x-1.5">
                      <span className={`text-[10px] font-extrabold uppercase tracking-wider ${isAI ? 'text-slate-500 dark:text-slate-400' : 'text-blue-100'}`}>
                        {isAI ? (isAyush ? `🌿 ${t('ai_label_ayush')}` : `🩺 ${t('ai_label_allopathy')}`) : t('you_patient')}
                      </span>
                    </div>

                    <div className="flex items-center space-x-2">
                      {msg.inputType && msg.inputType !== 'text' && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/10 text-white font-medium">
                          {msg.inputType === 'voice' ? '🎤 Voice' : '👆 Touch'}
                        </span>
                      )}
                      <span className={`text-[10px] ${isAI ? 'text-slate-400 dark:text-slate-500' : 'text-blue-100'}`}>
                        {msg.timestamp}
                      </span>
                    </div>
                  </div>

                  <p className="text-sm sm:text-[15px] font-medium leading-relaxed whitespace-pre-wrap">
                    {msg.text}
                  </p>

                  {/* Message Action Bar */}
                  <div className="mt-3 pt-2 border-t border-slate-200/50 dark:border-slate-700/50 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      {isAI && (
                        <button
                          onClick={() => handleSpeakText(msg.id, msg.text)}
                          className={`inline-flex items-center space-x-1.5 text-xs font-bold px-2.5 py-1 rounded-lg transition-colors ${
                            isSpeaking 
                              ? 'bg-amber-100 text-amber-900 animate-pulse' 
                              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700'
                          }`}
                        >
                          {isSpeaking ? <Waves className="w-3.5 h-3.5 text-amber-700 animate-bounce" /> : <Volume2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                          <span>{isSpeaking ? t('stop_audio') : t('speak_btn')}</span>
                        </button>
                      )}
                    </div>

                    <button
                      onClick={() => handleCopyText(msg.id, msg.text)}
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md transition-colors"
                      title="Copy message"
                    >
                      {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {!isAI && (
                  <div className="w-9 h-9 rounded-2xl bg-slate-800 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <User className="w-5 h-5" />
                  </div>
                )}
              </div>
            );
          })}

          {/* AI Thinking Animation */}
          {loading && (
            <div className="flex items-start space-x-3.5">
              <div className={`w-9 h-9 rounded-2xl flex items-center justify-center text-white ${isAyush ? 'bg-emerald-600' : 'bg-blue-600'}`}>
                <Bot className="w-5 h-5" />
              </div>
              <div className="bg-slate-100 dark:bg-slate-800 rounded-3xl px-5 py-4 border border-slate-200/80 dark:border-slate-700 flex items-center space-x-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">{t('understanding_resp')}</span>
                <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce" />
                <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce [animation-delay:0.2s]" />
                <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce [animation-delay:0.4s]" />
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Dynamic Contextual Suggestion Chips */}
        {!isComplete && dynamicSuggestions.length > 0 && (
          <div className="px-4 sm:px-6 py-2 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200/60 dark:border-slate-700 overflow-x-auto flex items-center gap-2 no-scrollbar">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" /> {t('suggestions_label')}
            </span>
            {dynamicSuggestions.map((sug, sIdx) => (
              <button
                key={sIdx}
                onClick={() => handleSendMessage(sug, 'text')}
                disabled={loading}
                className="shrink-0 text-xs font-medium px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-300 hover:bg-blue-50/50 dark:hover:bg-slate-700 transition-all shadow-2xs"
              >
                "{sug}"
              </button>
            ))}
          </div>
        )}

        {/* Touch Choices / Quick Options */}
        {currentTouchOptions.length > 0 && !isComplete && (
          <div className="px-4 sm:px-6 pt-2.5 pb-2 bg-slate-50/95 dark:bg-slate-800/90 border-t border-slate-200/60 dark:border-slate-700">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
              {t('or_choose_touch')}
            </span>
            <TouchChoice
              options={currentTouchOptions}
              onSelect={(opt) => handleSendMessage(opt.value || opt.label, 'touch')}
              disabled={loading}
            />
          </div>
        )}

        {/* Completion Action Banner */}
        {isComplete && (
          <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 border-t border-emerald-200 dark:border-emerald-900 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-emerald-950 dark:text-emerald-200">
                  {t('intake_complete_title')}
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  {t('intake_complete_desc')}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2 w-full sm:w-auto">
              <button
                onClick={() => setPatientStep('documents')}
                className={`flex-1 sm:flex-initial px-5 py-2.5 rounded-xl text-white font-bold text-sm shadow-md transition-all ${
                  isAyush ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {t('upload_reports_btn')}
              </button>
              <button
                onClick={() => setPatientStep('summary')}
                className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold text-sm hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
              >
                {t('view_summary_btn')}
              </button>
            </div>
          </div>
        )}

        {/* Bottom Input Bar with Mic, Readout Toggle, and Medicine Selector */}
        {!isComplete && (
          <div className="p-3.5 sm:p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row items-center gap-2.5">
              
              {/* Voice Microphone Controller & Auto-Speak Toggle */}
              <div className="flex items-center space-x-1.5 shrink-0">
                <VoiceInput
                  compact
                  autoStartSignal={autoStartMicSignal}
                  onTranscriptComplete={(transcript) => handleSendMessage(transcript, 'voice')}
                  disabled={loading}
                />
                
                {/* Auto Speak Readout Toggle (Beside Mic) */}
                <button
                  type="button"
                  onClick={() => {
                    if (autoSpeakAI) {
                      speechService.stopSpeaking();
                    }
                    setAutoSpeakAI(!autoSpeakAI);
                  }}
                  className={`p-3 rounded-2xl border text-xs font-bold transition-all flex items-center space-x-1 ${
                    autoSpeakAI 
                      ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 shadow-2xs' 
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                  title={autoSpeakAI ? "Voice Auto-Readout is ON (Click to mute)" : "Voice Auto-Readout is OFF (Click to turn on)"}
                >
                  {autoSpeakAI ? <Volume2 className="w-5 h-5 text-amber-600" /> : <VolumeX className="w-5 h-5" />}
                </button>

                {/* Medicine Type Switcher beside Mic */}
                <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setMode('allopathy')}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 ${
                      !isAyush 
                        ? 'bg-blue-600 text-white shadow-xs' 
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                    title={t('mode_allopathy')}
                  >
                    <Stethoscope className="w-3.5 h-3.5" />
                    <span>{t('allopathy_short')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('ayush')}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 ${
                      isAyush 
                        ? 'bg-emerald-600 text-white shadow-xs' 
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                    title={t('mode_ayush')}
                  >
                    <Leaf className="w-3.5 h-3.5" />
                    <span>{t('ayush_short')}</span>
                  </button>
                </div>

                {/* Upload Report Button */}
                <button
                  type="button"
                  onClick={() => setPatientStep('documents')}
                  className="p-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-2xl border border-slate-200 dark:border-slate-700 transition-colors"
                  title="Upload medical records / reports"
                >
                  <Paperclip className="w-5 h-5" />
                </button>
              </div>

              {/* Text Form with Send */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage(inputText, 'text');
                }}
                className="flex-1 w-full flex items-center space-x-2"
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={t('type_message_placeholder')}
                  disabled={loading}
                  className="flex-1 px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800 transition-all shadow-inner"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || loading}
                  className={`p-3.5 rounded-2xl text-white shadow-md transition-all ${
                    isAyush ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
                  } disabled:opacity-40 disabled:cursor-not-allowed`}
                >
                  <Send className="w-5 h-5" />
                </button>
              </form>

            </div>
          </div>
        )}

      </div>

      {/* Live Structured Clinical Notebook Drawer */}
      {showLiveSummary && (
        <div className="w-full lg:w-80 bg-slate-50 dark:bg-slate-800/90 rounded-3xl border border-slate-200 dark:border-slate-700 p-5 shadow-lg flex flex-col justify-between shrink-0 animate-in slide-in-from-right-4 duration-300">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700 mb-4">
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">{t('live_notebook_title')}</h4>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 rounded-full">
                {t('realtime_badge')}
              </span>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 shadow-2xs">
                <span className="font-bold text-slate-400 uppercase text-[9px] block">{t('summary_chief_complaint')}</span>
                <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">
                  {formatChiefComplaint(extractedFields.chiefComplaint)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700">
                  <span className="font-bold text-slate-400 uppercase text-[9px] block">{t('duration_label')}</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {extractedFields.duration || t('not_specified')}
                  </span>
                </div>
                <div className="p-2.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700">
                  <span className="font-bold text-slate-400 uppercase text-[9px] block">{t('pain_level')}</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {extractedFields.severity || t('not_specified')}
                  </span>
                </div>
              </div>

              {/* AYUSH specific parameters if in AYUSH mode */}
              {isAyush && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-900 space-y-1.5">
                  <span className="font-bold text-emerald-900 dark:text-emerald-300 uppercase text-[9px] block">{t('summary_ayush_params')}</span>
                  {extractedFields.prakriti && <div className="text-[11px] text-emerald-800 dark:text-emerald-200 font-semibold">• {extractedFields.prakriti}</div>}
                  {extractedFields.agni && <div className="text-[11px] text-emerald-800 dark:text-emerald-200 font-semibold">• {extractedFields.agni}</div>}
                  {extractedFields.koshtha && <div className="text-[11px] text-emerald-800 dark:text-emerald-200 font-semibold">• {extractedFields.koshtha}</div>}
                </div>
              )}

              <div className="p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700 shadow-2xs">
                <span className="font-bold text-slate-400 uppercase text-[9px] block">{t('location_character_label')}</span>
                <p className="font-medium text-slate-700 dark:text-slate-300">
                  {extractedFields.location || t('pending_label')} {extractedFields.character ? `• ${extractedFields.character}` : ''}
                </p>
              </div>

              {extractedFields.aggravatingFactors && (
                <div className="p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700">
                  <span className="font-bold text-slate-400 uppercase text-[9px] block mb-1">{t('triggers_label')}</span>
                  <div className="space-y-1">
                    {(Array.isArray(extractedFields.aggravatingFactors) ? extractedFields.aggravatingFactors : [extractedFields.aggravatingFactors]).map((trig, idx) => (
                      <span key={idx} className="text-[10px] font-semibold block text-amber-700 dark:text-amber-300">
                        • {String(trig)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {extractedFields.associatedSymptoms && extractedFields.associatedSymptoms.length > 0 && (
                <div className="p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-700">
                  <span className="font-bold text-slate-400 uppercase text-[9px] block mb-1">{t('associated_label')}</span>
                  <div className="flex flex-wrap gap-1">
                    {extractedFields.associatedSymptoms.map((sym, idx) => (
                      <span key={idx} className="text-[10px] font-semibold px-2 py-0.5 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded-full">
                        {sym}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-700 text-[10px] text-slate-500 dark:text-slate-400 font-medium flex items-center justify-between">
            <span>Interviewer: {geminiConnected ? `Gemini LLM (${geminiModel})` : 'Semantic Clinical NLP'}</span>
            <span>Live Session</span>
          </div>
        </div>
      )}

        </div>
      )}

    </div>
  );
};
