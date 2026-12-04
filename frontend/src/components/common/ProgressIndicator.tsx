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

  const activeStep = STEPS[currentIndex] || STEPS[0];
  const progressPct = Math.round(((currentIndex + 1) / STEPS.length) * 100);

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl p-3 sm:p-4 border border-slate-200 dark:border-slate-800 shadow-sm mb-4 sm:mb-6 transition-colors">
      {/* Compact Mobile Progress Bar Header */}
      <div className="flex items-center justify-between mb-2 md:hidden">
        <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
          Step {currentIndex + 1} of {STEPS.length}: {t(activeStep.labelKey) || activeStep.labelFallback}
        </span>
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
          {progressPct}%
        </span>
      </div>
      <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mb-2.5 md:hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${isAyush ? 'bg-emerald-600' : 'bg-blue-600'}`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Step Pills Row */}
      <div className="flex items-center justify-start md:justify-between overflow-x-auto no-scrollbar py-0.5 gap-1.5 md:gap-1">
        {STEPS.map((step, idx) => {
          const isCompleted = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          const StepIcon = step.icon;

          return (
            <React.Fragment key={step.key}>
              <button
                type="button"
                disabled={!isCompleted}
                onClick={() => isCompleted && onStepClick && onStepClick(step.key)}
                className={`flex items-center space-x-2 px-2.5 py-1.5 rounded-xl transition-all select-none shrink-0 ${
                  isCurrent
                    ? `${isAyush ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500' : 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 ring-2 ring-blue-500'} font-bold`
                    : isCompleted
                    ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer font-medium'
                    : 'text-slate-400 dark:text-slate-500 font-normal opacity-60 cursor-default'
                }`}
              >
                <div
                  className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 transition-colors ${
                    isCompleted || isCurrent
                      ? `${isAyush ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'}`
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <StepIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                </div>

                <div className="flex flex-col text-left">
                  <span className="text-[9px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold leading-tight">
                    0{idx + 1}
                  </span>
                  <span className="text-xs whitespace-nowrap">
                    {t(step.labelKey) || step.labelFallback}
                  </span>
                </div>
              </button>

              {idx < STEPS.length - 1 && (
                <div
                  className={`hidden xl:block h-0.5 flex-1 min-w-[10px] rounded-full mx-0.5 transition-colors ${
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
