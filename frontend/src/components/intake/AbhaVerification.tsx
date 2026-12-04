import React, { useState } from 'react';
import { ShieldCheck, UserCheck, Sparkles, ArrowRight, CheckCircle2, Building, Phone, Calendar } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { PatientInfo } from '../../types';

export const AbhaVerification: React.FC = () => {
  const { t, language } = useLanguage();
  const { mode, themeClasses, isAyush } = useMode();
  const { loginPatient, setPatientStep } = useAuth();

  const [abhaInput, setAbhaInput] = useState('DEMO-ABHA-1045');
  const [loading, setLoading] = useState(false);
  const [verifiedPatient, setVerifiedPatient] = useState<PatientInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!abhaInput.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const res = await api.loginPatient(abhaInput.trim(), language, mode);
      setVerifiedPatient(res);
    } catch (err: any) {
      setError(err.message || 'Verification failed. Try DEMO-ABHA-1045');
    } finally {
      setLoading(false);
    }
  };

  const handleProceed = () => {
    if (verifiedPatient) {
      loginPatient(verifiedPatient);
      setPatientStep('consent');
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-10 border border-slate-200 dark:border-slate-800 shadow-xl transition-colors">
      
      {/* Header */}
      <div className="text-center mb-6 sm:mb-8">
        <div className={`inline-flex p-3 rounded-2xl ${themeClasses.badgeBg} ${themeClasses.primaryText} mb-4 shadow-sm`}>
          <UserCheck className="w-8 h-8" />
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          {t('abha_title')}
        </h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {t('abha_subtitle')}
        </p>
      </div>

      {/* Sandbox Demo Quick Preset Bar */}
      <div className="mb-6 p-3.5 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="flex items-center space-x-2.5 min-w-0">
          <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="text-xs font-semibold text-amber-900 dark:text-amber-200">
            {t('demo_hint')}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            setAbhaInput('DEMO-ABHA-1045');
            handleVerify();
          }}
          className="text-xs font-bold text-amber-800 dark:text-amber-200 bg-white dark:bg-slate-800 px-3.5 py-2 sm:py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 shadow-sm hover:bg-amber-100 dark:hover:bg-slate-700 transition-colors shrink-0 whitespace-nowrap text-center"
        >
          Autofill Demo
        </button>
      </div>

      {/* Input Form */}
      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
            ABHA Number / ABHA Address / Mobile
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={abhaInput}
              onChange={(e) => setAbhaInput(e.target.value)}
              placeholder={t('abha_placeholder')}
              className="flex-1 min-w-0 px-4 py-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white text-sm sm:text-base font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800 transition-all shadow-inner"
            />
            <button
              type="submit"
              disabled={loading}
              className={`w-full sm:w-auto px-6 py-3.5 rounded-2xl font-bold text-sm text-white shadow-md transition-all shrink-0 whitespace-nowrap ${
                isAyush ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
              } disabled:opacity-50`}
            >
              {loading ? 'Verifying...' : t('verify_abha_btn')}
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="mt-4 p-3 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-xs rounded-xl border border-red-200 dark:border-red-800">
          {error}
        </div>
      )}

      {/* Verified Patient Card */}
      {verifiedPatient && (
        <div className="mt-8 p-4 sm:p-6 bg-slate-50 dark:bg-slate-800/70 rounded-2xl border border-slate-200 dark:border-slate-700 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-200 dark:border-slate-700">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {t('verified_badge')}
              </span>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
              {t('sandbox_badge')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-slate-400 font-semibold">{t('patient_name')}</span>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{verifiedPatient.name}</p>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">{t('abha_address_label')}</span>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{verifiedPatient.abhaAddress}</p>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">{t('patient_age_gender')}</span>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{verifiedPatient.age} Yrs / {verifiedPatient.gender}</p>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">Phone</span>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{verifiedPatient.phone}</p>
            </div>
          </div>

          <button
            onClick={handleProceed}
            className={`w-full mt-6 py-3.5 px-6 rounded-2xl text-white font-bold text-sm sm:text-base flex items-center justify-center space-x-2 shadow-lg transition-all ${
              isAyush ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            <span>{t('continue_btn')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ABDM Disclaimer Notice */}
      <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-center space-x-2 text-[11px] text-slate-400 dark:text-slate-500 text-center">
        <Building className="w-3.5 h-3.5" />
        <span>Ayushman Bharat Digital Mission (ABDM) Interoperability Gateway Sandbox</span>
      </div>

    </div>
  );
};
