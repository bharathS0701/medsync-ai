import React from 'react';
import { Stethoscope, Leaf } from 'lucide-react';
import { useMode } from '../../context/ModeContext';
import { useLanguage } from '../../context/LanguageContext';

export const ModeSelector: React.FC = () => {
  const { mode, setMode, isAyush } = useMode();
  const { t } = useLanguage();

  return (
    <div className="flex items-center p-1 bg-slate-100/90 dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700 shadow-inner">
      <button
        onClick={() => setMode('allopathy')}
        className={`flex items-center space-x-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
          !isAyush
            ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-sm border border-blue-100 dark:border-blue-800 font-bold'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
        }`}
        title={t('mode_allopathy_sub')}
      >
        <Stethoscope className={`w-3.5 h-3.5 ${!isAyush ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`} />
        <span className="hidden md:inline">{t('mode_allopathy')}</span>
        <span className="md:hidden">Allopathy</span>
      </button>

      <button
        onClick={() => setMode('ayush')}
        className={`flex items-center space-x-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
          isAyush
            ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-400 shadow-sm border border-emerald-100 dark:border-emerald-800 font-bold'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
        }`}
        title={t('mode_ayush_sub')}
      >
        <Leaf className={`w-3.5 h-3.5 ${isAyush ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`} />
        <span className="hidden md:inline">{t('mode_ayush')}</span>
        <span className="md:hidden">AYUSH</span>
      </button>
    </div>
  );
};
