import React, { createContext, useContext, useState, useEffect } from 'react';
import { MedicalMode } from '../types';

interface ModeContextType {
  mode: MedicalMode;
  setMode: (mode: MedicalMode) => void;
  toggleMode: () => void;
  isAyush: boolean;
  themeClasses: {
    primaryBg: string;
    primaryBgHover: string;
    primaryText: string;
    primaryBorder: string;
    primaryRing: string;
    badgeBg: string;
    badgeText: string;
    cardBorder: string;
    accentGlow: string;
    navActive: string;
    progressFill: string;
  };
}

const ModeContext = createContext<ModeContextType | undefined>(undefined);

export const ModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setModeState] = useState<MedicalMode>(() => {
    const saved = localStorage.getItem('medsync_mode');
    return (saved as MedicalMode) || 'allopathy';
  });

  const setMode = (newMode: MedicalMode) => {
    setModeState(newMode);
    localStorage.setItem('medsync_mode', newMode);
  };

  const toggleMode = () => {
    const newMode = mode === 'allopathy' ? 'ayush' : 'allopathy';
    setMode(newMode);
  };

  const isAyush = mode === 'ayush';

  const themeClasses = isAyush
    ? {
        primaryBg: 'bg-emerald-600',
        primaryBgHover: 'hover:bg-emerald-700',
        primaryText: 'text-emerald-600 dark:text-emerald-400',
        primaryBorder: 'border-emerald-500',
        primaryRing: 'focus:ring-emerald-500',
        badgeBg: 'bg-emerald-100 dark:bg-emerald-950/70',
        badgeText: 'text-emerald-800 dark:text-emerald-300',
        cardBorder: 'border-emerald-200 dark:border-emerald-800',
        accentGlow: 'shadow-emerald-100 dark:shadow-emerald-950/40',
        navActive: 'border-emerald-600 text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/50',
        progressFill: 'bg-emerald-600',
      }
    : {
        primaryBg: 'bg-blue-600',
        primaryBgHover: 'hover:bg-blue-700',
        primaryText: 'text-blue-600 dark:text-blue-400',
        primaryBorder: 'border-blue-500',
        primaryRing: 'focus:ring-blue-500',
        badgeBg: 'bg-blue-100 dark:bg-blue-950/70',
        badgeText: 'text-blue-800 dark:text-blue-300',
        cardBorder: 'border-blue-200 dark:border-blue-800',
        accentGlow: 'shadow-blue-100 dark:shadow-blue-950/40',
        navActive: 'border-blue-600 text-blue-700 bg-blue-50 dark:text-blue-300 dark:bg-blue-950/50',
        progressFill: 'bg-blue-600',
      };

  return (
    <ModeContext.Provider value={{ mode, setMode, toggleMode, isAyush, themeClasses }}>
      <div className={isAyush ? 'theme-ayush' : 'theme-allopathy'}>
        {children}
      </div>
    </ModeContext.Provider>
  );
};

export const useMode = () => {
  const context = useContext(ModeContext);
  if (!context) {
    throw new Error('useMode must be used within a ModeProvider');
  }
  return context;
};
