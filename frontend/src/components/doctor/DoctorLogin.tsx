import React, { useState } from 'react';
import { Stethoscope, Lock, User, Sparkles, Shield, AlertCircle, ArrowRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

export const DoctorLogin: React.FC = () => {
  const { t } = useLanguage();
  const { isAyush, themeClasses } = useMode();
  const { loginDoctor } = useAuth();

  const [username, setUsername] = useState('dr.sharma');
  const [password, setPassword] = useState('demo123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.loginDoctor(username, password);
      loginDoctor(res);
    } catch (err: any) {
      setError(err.message || 'Login failed. Use demo doctor accounts below.');
    } finally {
      setLoading(false);
    }
  };

  const autofillDoctor = (user: string, pass: string) => {
    setUsername(user);
    setPassword(pass);
  };

  return (
    <div className="max-w-md mx-auto bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-10 border border-slate-200 dark:border-slate-800 shadow-2xl transition-colors">
      
      {/* Header */}
      <div className="text-center mb-8">
        <div className={`inline-flex p-3 rounded-2xl ${themeClasses.badgeBg} ${themeClasses.primaryText} mb-4 shadow-sm`}>
          <Shield className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
          {t('doctor_dash_title')}
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-medium">
          Physician Consultation & History Review Access
        </p>
      </div>

      {/* Quick Autofill Presets */}
      <div className="mb-6 p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl space-y-2">
        <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>Demo Doctor Accounts:</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => autofillDoctor('dr.sharma', 'demo123')}
            className="p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-left hover:border-blue-300 dark:hover:border-blue-600 transition-colors shadow-2xs"
          >
            <span className="font-bold text-xs text-blue-700 dark:text-blue-400 block truncate">Dr. Rajesh Sharma</span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 block">MD (Internal Med)</span>
          </button>
          <button
            type="button"
            onClick={() => autofillDoctor('dr.vaidya', 'demo123')}
            className="p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-left hover:border-emerald-300 dark:hover:border-emerald-600 transition-colors shadow-2xs"
          >
            <span className="font-bold text-xs text-emerald-700 dark:text-emerald-400 block truncate">Dr. Ananya Vaidya</span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 block">BAMS (Ayurveda)</span>
          </button>
        </div>
      </div>

      {/* Login Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
            Doctor ID / Username
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. dr.sharma"
              className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800 transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
            Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800 transition-all"
            />
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-xs rounded-xl border border-red-200 dark:border-red-800 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className={`w-full py-3.5 px-6 rounded-2xl text-white font-bold text-sm flex items-center justify-center space-x-2 shadow-lg transition-all ${
            isAyush ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          <span>{loading ? 'Authenticating...' : t('doctor_login_btn')}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

    </div>
  );
};
