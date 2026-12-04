import React, { useState, useEffect } from 'react';
import { 
  Activity, Leaf, Stethoscope, User, Shield, Sparkles, LogOut, 
  Home, Sun, Moon, FileText, UploadCloud, FolderLock 
} from 'lucide-react';
import { useMode } from '../../context/ModeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { ModeSelector } from './ModeSelector';
import { LanguageSelector } from './LanguageSelector';

export const Header: React.FC = () => {
  const { mode, isAyush, themeClasses } = useMode();
  const { t } = useLanguage();
  const { 
    activeRole, 
    patient, 
    doctor, 
    currentView, 
    setCurrentView, 
    patientStep,
    setPatientStep, 
    logout, 
    launchDemoScenario 
  } = useAuth();
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('medsync_theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('medsync_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('medsync_theme', 'light');
    }
  }, [darkMode]);

  const handleOpenMyRecords = () => {
    if (activeRole === 'PATIENT' || patient) {
      setCurrentView('patient_flow');
      setPatientStep('records');
    } else {
      setCurrentView('patient_flow');
      setPatientStep('identify');
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
      <div className="max-w-[92rem] mx-auto px-3 sm:px-6 lg:px-8">
        {/* Primary Navigation Row */}
        <div className="flex items-center justify-between h-14 sm:h-16 lg:h-[72px] gap-2 sm:gap-3">
          
          {/* Logo & Brand */}
          <div
            className="flex items-center gap-2.5 sm:gap-3 cursor-pointer min-w-0 shrink-0"
            onClick={() => setCurrentView('landing')}
          >
            <div className={`p-2 sm:p-2.5 rounded-xl text-white shadow-md transition-all duration-300 shrink-0 ${isAyush ? 'bg-emerald-600 shadow-emerald-200 dark:shadow-emerald-950' : 'bg-blue-600 shadow-blue-200 dark:shadow-blue-950'}`}>
              {isAyush ? <Leaf className="w-5 h-5 sm:w-6 sm:h-6" /> : <Stethoscope className="w-5 h-5 sm:w-6 sm:h-6" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-lg sm:text-xl lg:text-2xl font-black tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                  MEDI<span className={themeClasses.primaryText}>KIOSK</span>
                </span>
                <span className={`hidden sm:inline-flex text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full whitespace-nowrap ${themeClasses.badgeBg} ${themeClasses.badgeText}`}>
                  {isAyush ? t('ayush_short') : t('allopathy_short')}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium hidden xl:block truncate">
                {t('brand_subtitle')}
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            
            {/* Desktop-only primary links (moved to compact secondary bar below lg) */}
            <button
              type="button"
              onClick={handleOpenMyRecords}
              className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all shadow-sm border ${
                patientStep === 'records' && currentView === 'patient_flow'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
              title={t('upload_my_records')}
            >
              <UploadCloud className={`w-4 h-4 shrink-0 ${patientStep === 'records' && currentView === 'patient_flow' ? 'text-white' : 'text-blue-600 dark:text-blue-400'}`} />
              <span>{t('upload_my_records')}</span>
            </button>

            <button
              type="button"
              onClick={launchDemoScenario}
              className="hidden 2xl:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 border border-amber-200 dark:border-amber-800 transition-colors shadow-sm"
              title="Preload 3-day stomach pain demo scenario"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{t('quick_demo')}</span>
            </button>

            <div className="hidden lg:block">
              <ModeSelector />
            </div>

            {/* Light / Dark Mode Toggle */}
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="inline-flex items-center gap-1.5 p-2 lg:px-2.5 lg:py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors shrink-0"
              title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
              <span className="hidden xl:inline">{darkMode ? 'Light' : 'Dark'}</span>
            </button>

            {/* Multilingual Selector */}
            <LanguageSelector />

            {/* User Session or Portal Buttons */}
            {activeRole ? (
              <div className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 border-l border-slate-200 dark:border-slate-800 shrink-0">
                <div className="hidden sm:flex flex-col text-right max-w-[130px]">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                    {activeRole === 'DOCTOR' ? doctor?.name : patient?.name || 'Demo Patient'}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate">
                    {activeRole === 'DOCTOR' ? doctor?.department : `ID: ${patient?.patientId || 'P1001'}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-xl transition-colors"
                  title={t('logout')}
                >
                  <LogOut className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 shrink-0">
                {currentView !== 'landing' && (
                  <button
                    type="button"
                    onClick={() => setCurrentView('landing')}
                    className="p-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                    title="Home"
                  >
                    <Home className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCurrentView('doctor_portal')}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs font-semibold whitespace-nowrap text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all border border-slate-200 dark:border-slate-700"
                >
                  <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-600 dark:text-slate-400 shrink-0" />
                  <span className="hidden sm:inline">{t('doctor_portal')}</span>
                  <span className="sm:hidden">Doctor</span>
                </button>
              </div>
            )}

          </div>
        </div>

        {/* Mobile & Tablet Utility Sub-bar (Prevents crowding top navbar on <1024px) */}
        <div className="lg:hidden border-t border-slate-100 dark:border-slate-800 py-2 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
          <ModeSelector />

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenMyRecords}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
                patientStep === 'records' && currentView === 'patient_flow'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              <UploadCloud className={`w-3.5 h-3.5 shrink-0 ${patientStep === 'records' && currentView === 'patient_flow' ? 'text-white' : 'text-blue-600 dark:text-blue-400'}`} />
              <span>{t('upload_my_records')}</span>
            </button>

            <button
              type="button"
              onClick={launchDemoScenario}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{t('quick_demo')}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
