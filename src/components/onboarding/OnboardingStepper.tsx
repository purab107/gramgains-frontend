'use client';

import React, { useState, useEffect } from 'react';
import { Minus, Plus } from 'lucide-react';

export interface OnboardingStepperProps {
  label: string;
  sublabel: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  stepIndex?: number;
  onChange: (val: number) => void;
  // Optional customizations for custom display (e.g. feet/inches 5'11")
  displayValue?: string;
  onManualTextSubmit?: (text: string) => void;
  headerAccessory?: React.ReactNode;
  secondaryText?: string;
  onStepDecrease?: () => void;
  onStepIncrease?: () => void;
  isMinusDisabled?: boolean;
  isPlusDisabled?: boolean;
}

export const OnboardingStepper: React.FC<OnboardingStepperProps> = ({
  label,
  sublabel,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
  displayValue,
  onManualTextSubmit,
  headerAccessory,
  secondaryText,
  onStepDecrease,
  onStepIncrease,
  isMinusDisabled,
  isPlusDisabled,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [localInput, setLocalInput] = useState(displayValue ?? String(value));

  useEffect(() => {
    if (!isFocused) {
      setLocalInput(displayValue ?? String(value));
    }
  }, [value, displayValue, isFocused]);

  const handleMinus = () => {
    if (onStepDecrease) {
      onStepDecrease();
    } else {
      onChange(Math.max(min, Math.round((value - step) * 10) / 10));
    }
  };

  const handlePlus = () => {
    if (onStepIncrease) {
      onStepIncrease();
    } else {
      onChange(Math.min(max, Math.round((value + step) * 10) / 10));
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    if (onManualTextSubmit) {
      onManualTextSubmit(localInput);
    } else {
      const num = parseFloat(localInput);
      if (isNaN(num)) {
        setLocalInput(String(value));
      } else {
        const clamped = Math.min(max, Math.max(min, Math.round(num * 10) / 10));
        onChange(clamped);
        setLocalInput(String(clamped));
      }
    }
  };

  const minusDisabled = isMinusDisabled ?? (value <= min);
  const plusDisabled = isPlusDisabled ?? (value >= max);

  return (
    <div className="py-3.5 sm:py-4 flex items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="text-base sm:text-lg font-medium text-white">{label}</div>
          {headerAccessory}
        </div>
        <div className="text-xs sm:text-sm text-zinc-500 mt-0.5">{sublabel}</div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={handleMinus}
          disabled={minusDisabled}
          className="h-10 w-10 rounded-full border border-zinc-700/80 bg-[#0E1513] flex items-center justify-center text-zinc-300 hover:border-zinc-500 hover:text-white disabled:opacity-25 disabled:cursor-not-allowed transition-colors duration-150 active:scale-90"
          aria-label={`Decrease ${label}`}
        >
          <Minus className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center justify-center">
          <div className="relative flex items-center justify-center">
            <input
              type="text"
              inputMode={displayValue ? 'text' : 'decimal'}
              value={isFocused ? localInput : (displayValue ?? String(value))}
              onFocus={() => {
                setIsFocused(true);
                setLocalInput(displayValue ?? String(value));
              }}
              onChange={(e) => {
                setLocalInput(e.target.value);
                if (!onManualTextSubmit) {
                  const num = parseFloat(e.target.value);
                  if (!isNaN(num) && num >= min && num <= max) {
                    onChange(num);
                  }
                }
              }}
              onBlur={handleBlur}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className="w-16 sm:w-20 text-center text-xl font-bold font-mono text-white bg-zinc-900/40 hover:bg-zinc-900/80 focus:bg-[#0E1513] rounded-xl border border-zinc-800/80 hover:border-zinc-700 focus:border-emerald-500/70 focus:ring-1 focus:ring-emerald-500/30 transition-all outline-none py-1.5 px-1 cursor-text"
              aria-label={label}
            />
            {unit && (
              <span className="text-xs font-normal text-zinc-400 -ml-1 pointer-events-none select-none hidden sm:inline">
                {unit}
              </span>
            )}
          </div>
          {secondaryText && (
            <span className="text-[10px] sm:text-[11px] text-zinc-400 font-mono mt-0.5 select-none">
              {secondaryText}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handlePlus}
          disabled={plusDisabled}
          className="h-10 w-10 rounded-full border border-zinc-700/80 bg-[#0E1513] flex items-center justify-center text-zinc-300 hover:border-zinc-500 hover:text-white disabled:opacity-25 disabled:cursor-not-allowed transition-colors duration-150 active:scale-90"
          aria-label={`Increase ${label}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default OnboardingStepper;
