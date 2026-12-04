import React, { useState } from 'react';
import { ShieldCheck, Volume2, VolumeX, CheckCircle, XCircle, FileText, Lock, Clock, Info } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';
import { useAuth } from '../../context/AuthContext';
import { speechService } from '../../services/speechService';
import { api } from '../../services/api';

export const ConsentScreen: React.FC = () => {
  const { t, language } = useLanguage();
  const { themeClasses, isAyush } = useMode();
  const { patient, setPatientStep, logout } = useAuth();

  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const audioExplanationText = language === 'hi'
    ? "नमस्ते। डॉक्टर परामर्श से पहले, आपकी स्वास्थ्य समस्या, दर्द का इतिहास और पुरानी पर्चियों को सुरक्षित रूप से व्यवस्थित करने के लिए हमें आपकी अनुमति चाहिए। यह जानकारी केवल आपके डॉक्टर को दिखाई जाएगी।"
    : language === 'ta'
    ? "வணக்கம். மருத்துவர் ஆலோசனைக்கு முன் உங்கள் உடல்நல விவரங்களை சேகரித்து சரிபார்க்க உங்கள் அனுமதி தேவை. நீங்கள் அனுமதித்தால் மட்டுமே உங்கள் மருத்துவர் இதை பார்க்க முடியும்."
    : "Hello. Before your doctor consultation, we need your consent to collect and structure your clinical symptoms and medical history. Your health information is private and will only be shared with your consulting physician upon your direct authorization.";

  const toggleAudioExplanation = () => {
    if (isPlayingAudio) {
      speechService.stopSpeaking();
      setIsPlayingAudio(false);
    } else {
      setIsPlayingAudio(true);
      speechService.speak(audioExplanationText, language, () => {
        setIsPlayingAudio(false);
      });
    }
  };

  const handleConsent = async (accepted: boolean) => {
    speechService.stopSpeaking();
    if (!accepted) {
      logout();
      return;
    }

    setSubmitting(true);
    try {
      if (patient?.patientId) {
        await api.submitConsent(patient.patientId, true);
      }
      setPatientStep('history');
    } catch (e) {
      // Proceed gracefully in demo mode
      setPatientStep('history');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-10 border border-slate-200 dark:border-slate-800 shadow-xl transition-colors">
      
      {/* Header */}
      <div className="text-center mb-8">
        <div className={`inline-flex p-3 rounded-2xl ${themeClasses.badgeBg} ${themeClasses.primaryText} mb-4 shadow-sm`}>
          <ShieldCheck className="w-8 h-8" />
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          {t('consent_title')}
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
          {t('consent_body')}
        </p>
      </div>

      {/* Audio Explanation Button (Accessibility for Elderly / Low Literacy) */}
      <div className="mb-6">
        <button
          type="button"
          onClick={toggleAudioExplanation}
          className={`w-full py-3.5 px-4 rounded-2xl flex items-center justify-center space-x-2 text-xs sm:text-sm font-bold transition-all ${
            isPlayingAudio
              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-2 border-amber-400 dark:border-amber-700 animate-pulse'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
          }`}
        >
          {isPlayingAudio ? <VolumeX className="w-5 h-5 text-amber-700 dark:text-amber-400" /> : <Volume2 className="w-5 h-5 text-blue-600 dark:text-blue-400" />}
          <span>{isPlayingAudio ? t('stop_audio') : t('consent_audio_btn')}</span>
        </button>
      </div>

      {/* Consent Details Box */}
      <div className="bg-slate-50 dark:bg-slate-800/70 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 space-y-3.5 mb-8 text-xs text-slate-700 dark:text-slate-300">
        <div className="flex items-start space-x-3">
          <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
          <span>{t('consent_purpose')}</span>
        </div>
        <div className="flex items-start space-x-3">
          <Lock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
          <span>{t('consent_scope')}</span>
        </div>
        <div className="flex items-start space-x-3">
          <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
          <span>{t('consent_validity')}</span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => handleConsent(false)}
          className="py-3.5 px-5 rounded-2xl border-2 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center space-x-2"
        >
          <XCircle className="w-4 h-4 text-slate-400" />
          <span>{t('decline_consent')}</span>
        </button>

        <button
          type="button"
          disabled={submitting}
          onClick={() => handleConsent(true)}
          className={`py-3.5 px-6 rounded-2xl text-white font-bold text-sm sm:text-base flex items-center justify-center space-x-2 shadow-lg transition-all ${
            isAyush ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          <CheckCircle className="w-5 h-5" />
          <span>{t('accept_consent')}</span>
        </button>
      </div>

      {/* Privacy note */}
      <div className="mt-6 text-center text-[11px] text-slate-400">
        You can revoke your consent at any time from your patient waiting dashboard.
      </div>

    </div>
  );
};
