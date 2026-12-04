import React from 'react';
import { Check, UserCheck, ShieldCheck, MessageSquarePlus, FileUp, FileText, Clock } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useMode } from '../../context/ModeContext';
import { PatientStep } from '../../context/AuthContext';

interface ProgressIndicatorProps {
  currentStep: PatientStep;
  onStepClick?: (step: PatientStep) => void;
}

const STEPS: { key: PatientStep; labelKey: string; labelFallback: string; icon: any }[] = [
  { key: 'identify', labelKey: 'step_identify', labelFallback: 'ABHA Login', icon: UserCheck },
  { key: 'consent', labelKey: 'step_consent', labelFallback: 'Consent', icon: ShieldCheck },
  { key: 'history', labelKey: 'step_history', labelFallback: 'AI Intake', icon: MessageSquarePlus },
  { key: 'documents', labelKey: 'step_documents', labelFallback: 'Uploads', icon: FileUp },
  { key: 'records', labelKey: 'step_records', labelFallback: 'My Records', icon: FileText },
  { key: 'summary', labelKey: 'step_summary', labelFallback: 'Summary', icon: FileText },
  { key: 'waiting', labelKey: 'step_waiting', labelFallback: 'Waiting Room', icon: Clock },
];

export const ProgressIndicator: React.FC<ProgressIndicatorProps> = ({ currentStep, onStepClick }) => {
  const { t } = useLanguage();
  const { themeClasses, isAyush } = useMode();

  const currentIndex = STEPS.findIndex(s => s.key === currentStep);

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl p-3 sm:p-4 border border-slate-200 dark:border-slate-800 shadow-sm mb-6 transition-colors">
      <div className="flex items-center justify-between overflow-x-auto no-scrollbar py-1">
        {STEPS.map((step, idx) => {
          const isCompleted = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          const StepIcon = step.icon;

          return (
            <React.Fragment key={step.key}>
              <div
                onClick={() => isCompleted && onStepClick && onStepClick(step.key)}
                className={`flex items-center space-x-2 px-2.5 sm:px-3 py-1.5 rounded-xl transition-all select-none shrink-0 ${
                  isCurrent
                    ? `${isAyush ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500' : 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 ring-2 ring-blue-500'} font-bold`
                    : isCompleted
                    ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer font-medium'
                    : 'text-slate-400 dark:text-slate-500 font-normal opacity-60'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold transition-colors ${
                    isCompleted
                      ? `${isAyush ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'}`
                      : isCurrent
                      ? `${isAyush ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'}`
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isCompleted ? <Check className="w-4 h-4" /> : <StepIcon className="w-4 h-4" />}
                </div>

                <div className="flex flex-col text-left">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold leading-tight">
                    0{idx + 1}
                  </span>
                  <span className="text-xs sm:text-sm whitespace-nowrap">
                    {t(step.labelKey) || step.labelFallback}
                  </span>
                </div>
              </div>

              {idx < STEPS.length - 1 && (
                <div
                  className={`h-0.5 w-4 sm:w-8 shrink-0 rounded-full mx-1 transition-colors ${
                    idx < currentIndex
                      ? `${isAyush ? 'bg-emerald-500' : 'bg-blue-500'}`
                      : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
