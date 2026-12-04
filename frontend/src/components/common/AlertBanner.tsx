import React from 'react';
import { AlertTriangle, PhoneCall, ShieldAlert, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { RedFlagAlert } from '../../types';

interface AlertBannerProps {
  alert: RedFlagAlert;
  onDismiss?: () => void;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({ alert, onDismiss }) => {
  const { t } = useLanguage();

  if (!alert.triggered) return null;

  return (
    <div className="w-full bg-red-600 text-white p-4 sm:p-5 rounded-2xl shadow-xl border-2 border-red-700 mb-6 animate-pulse duration-1000">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        
        <div className="flex items-start space-x-3.5">
          <div className="p-2.5 bg-white/20 backdrop-blur-sm rounded-xl shrink-0">
            <ShieldAlert className="w-7 h-7 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-black uppercase tracking-wider bg-white text-red-700 px-2 py-0.5 rounded-full">
                {t('emergency_title')}
              </span>
              {alert.keywordsFound && alert.keywordsFound.length > 0 && (
                <span className="text-xs font-medium text-red-100 hidden md:inline">
                  Trigger: "{alert.keywordsFound.join(', ')}"
                </span>
              )}
            </div>
            <p className="mt-1 text-sm sm:text-base font-bold leading-snug">
              {alert.message || "Potential emergency symptom detected. Please alert hospital/triage staff immediately."}
            </p>
            <p className="mt-0.5 text-xs text-red-100 font-medium">
              Do not wait for AI completion. Licensed medical staff must attend immediately.
            </p>
          </div>
        </div>

        {/* Emergency Action Buttons */}
        <div className="flex items-center space-x-2 w-full sm:w-auto shrink-0 justify-end">
          <a
            href="tel:108"
            className="flex-1 sm:flex-initial inline-flex items-center justify-center space-x-2 px-4 py-2.5 bg-white text-red-700 font-black text-sm rounded-xl shadow-lg hover:bg-red-50 transition-all cursor-pointer"
          >
            <PhoneCall className="w-4 h-4 text-red-700" />
            <span>{t('emergency_call_btn')}</span>
          </a>
          {onDismiss && (
            <button
              onClick={onDismiss}
              className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
              title="Acknowledge"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
