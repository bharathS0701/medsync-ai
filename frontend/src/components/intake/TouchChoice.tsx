import React from 'react';
import { TouchOption } from '../../types';
import { useMode } from '../../context/ModeContext';

interface TouchChoiceProps {
  options: TouchOption[];
  onSelect: (option: TouchOption) => void;
  disabled?: boolean;
}

export const TouchChoice: React.FC<TouchChoiceProps> = ({ options, onSelect, disabled }) => {
  const { isAyush } = useMode();

  if (!options || options.length === 0) return null;

  return (
    <div className="w-full my-1.5 sm:my-2">
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-2.5 sm:justify-start">
        {options.map((option, idx) => {
          return (
            <button
              key={`${option.value}_${idx}`}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(option)}
              className={`min-h-[42px] sm:min-h-[46px] px-3 sm:px-4 py-2 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold border-2 transition-all duration-200 transform active:scale-95 shadow-sm flex items-center justify-center text-center leading-tight ${
                isAyush
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/50 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/70 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800 hover:border-emerald-400 dark:hover:border-emerald-600'
                  : 'bg-blue-50/70 dark:bg-blue-950/50 hover:bg-blue-100/80 dark:hover:bg-blue-900/70 text-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-800 hover:border-blue-400 dark:hover:border-blue-600'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
