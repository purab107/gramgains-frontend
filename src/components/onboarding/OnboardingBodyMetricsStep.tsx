'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Ruler, ChevronDown, ChevronUp } from 'lucide-react';
import { slideVariants, slideDown } from './onboardingAnimations';
import { OnboardingStepper } from './OnboardingStepper';

// Convert cm to feet & inches display text
function cmToFeetInches(cm: number): { feet: number; inches: number; text: string } {
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return {
    feet,
    inches,
    text: `${feet}'${inches}"`,
  };
}

// Convert feet and inches to cm
function feetInchesToCm(feet: number, inches: number): number {
  const totalInches = feet * 12 + inches;
  return Math.round(totalInches * 2.54);
}

// Parse free-form feet/inches string e.g. "5'11", "5'11\"", "5 11", "5.11", "6'1", "180"
function parseFeetInchesInput(input: string): number | null {
  if (!input || !input.trim()) return null;
  const clean = input.trim().toLowerCase().replace(/"/g, '');

  // Case 1: 5'11 or 5' 11 or 5ft 11
  let match = clean.match(/^(\d+)['\sft]+(\d+)?/);
  if (match) {
    const feet = parseInt(match[1], 10);
    const inches = match[2] ? parseInt(match[2], 10) : 0;
    if (feet >= 3 && feet <= 8 && inches >= 0 && inches < 12) {
      return feetInchesToCm(feet, inches);
    }
  }

  // Case 2: 5.11 or 5.9 (often typed as 5.11 for 5'11")
  match = clean.match(/^(\d+)\.(\d+)$/);
  if (match) {
    const feet = parseInt(match[1], 10);
    const inches = parseInt(match[2], 10);
    if (feet >= 3 && feet <= 8 && inches >= 0 && inches <= 11) {
      return feetInchesToCm(feet, inches);
    }
  }

  // Case 3: 5 11 or 5-11
  match = clean.match(/^(\d+)[-\s]+(\d+)$/);
  if (match) {
    const feet = parseInt(match[1], 10);
    const inches = parseInt(match[2], 10);
    if (feet >= 3 && feet <= 8 && inches >= 0 && inches <= 11) {
      return feetInchesToCm(feet, inches);
    }
  }

  // Case 4: Single number: either feet ("5", "6") or accidental cm ("180") or total inches ("71")
  match = clean.match(/^(\d+)\s*(ft|')?$/);
  if (match) {
    const val = parseInt(match[1], 10);
    if (val >= 3 && val <= 8) {
      return feetInchesToCm(val, 0);
    }
    if (val >= 100 && val <= 250) {
      return val;
    }
    if (val >= 36 && val <= 96) {
      return Math.round(val * 2.54);
    }
  }

  return null;
}

interface OnboardingBodyMetricsStepProps {
  age: number;
  setAge: (val: number | ((prev: number) => number)) => void;
  heightCm: number;
  setHeightCm: (val: number | ((prev: number) => number)) => void;
  weightKg: number;
  setWeightKg: (val: number | ((prev: number) => number)) => void;
  bmr: number;
  direction: number;
}

export const OnboardingBodyMetricsStep: React.FC<OnboardingBodyMetricsStepProps> = ({
  age,
  setAge,
  heightCm,
  setHeightCm,
  weightKg,
  setWeightKg,
  bmr,
  direction,
}) => {
  const [showFormulaExplanation, setShowFormulaExplanation] = useState(false);
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ft'>('cm');

  return (
    <motion.div
      key="step-2"
      custom={direction}
      variants={slideVariants}
      initial="enter"
      animate="center"
      exit="exit"
      className="w-full text-left space-y-5"
    >
      <div>
        <motion.h1 
          variants={slideDown} 
          initial="hidden" 
          animate="visible" 
          custom={0}
          className="text-2xl sm:text-4xl font-semibold tracking-tight text-white"
        >
          Tell us about your body
        </motion.h1>
        <motion.p 
          variants={slideDown} 
          initial="hidden" 
          animate="visible" 
          custom={1}
          className="mt-1.5 sm:mt-2 text-xs sm:text-base text-zinc-400"
        >
          Used by the Mifflin-St Jeor equation to estimate resting caloric burn.
        </motion.p>
      </div>

      {/* Full-Width Borderless Rows with Dividers & Steppers */}
      <div className="w-full divide-y divide-zinc-800/60">
        <OnboardingStepper
          label="Age"
          sublabel="Years old"
          value={age}
          min={14}
          max={100}
          onChange={(val) => setAge(val)}
        />

        <OnboardingStepper
          label="Height"
          headerAccessory={
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0E1513] border border-zinc-800 text-[11px] font-medium ml-1">
              <button
                type="button"
                onClick={() => setHeightUnit('cm')}
                className={`px-2 py-0.5 rounded-md transition-all ${
                  heightUnit === 'cm'
                    ? 'bg-emerald-500 text-black font-semibold shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                cm
              </button>
              <button
                type="button"
                onClick={() => setHeightUnit('ft')}
                className={`px-2 py-0.5 rounded-md transition-all ${
                  heightUnit === 'ft'
                    ? 'bg-emerald-500 text-black font-semibold shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                ft
              </button>
            </div>
          }
          sublabel={heightUnit === 'cm' ? 'Standing height (cm)' : 'Standing height (feet & inches)'}
          value={heightCm}
          min={heightUnit === 'cm' ? 100 : 91}
          max={heightUnit === 'cm' ? 250 : 244}
          unit={heightUnit === 'cm' ? 'cm' : undefined}
          displayValue={heightUnit === 'ft' ? cmToFeetInches(heightCm).text : undefined}
          secondaryText={
            heightUnit === 'cm'
              ? `≈ ${cmToFeetInches(heightCm).text}`
              : `≈ ${heightCm} cm`
          }
          onChange={(val) => setHeightCm(val)}
          onStepDecrease={
            heightUnit === 'ft'
              ? () => {
                  const inches = Math.round(heightCm / 2.54);
                  setHeightCm(Math.max(91, Math.round((inches - 1) * 2.54)));
                }
              : undefined
          }
          onStepIncrease={
            heightUnit === 'ft'
              ? () => {
                  const inches = Math.round(heightCm / 2.54);
                  setHeightCm(Math.min(244, Math.round((inches + 1) * 2.54)));
                }
              : undefined
          }
          isMinusDisabled={heightUnit === 'ft' ? Math.round(heightCm / 2.54) <= 36 : heightCm <= 100}
          isPlusDisabled={heightUnit === 'ft' ? Math.round(heightCm / 2.54) >= 96 : heightCm >= 250}
          onManualTextSubmit={
            heightUnit === 'ft'
              ? (text) => {
                  const cm = parseFeetInchesInput(text);
                  if (cm) setHeightCm(cm);
                }
              : undefined
          }
        />

        <OnboardingStepper
          label="Weight"
          sublabel="Current body weight (kg)"
          value={weightKg}
          min={30}
          max={250}
          step={0.5}
          unit="kg"
          onChange={(val) => setWeightKg(val)}
        />
      </div>

      {/* Live Metabolic Calculation Pill */}
      <motion.div 
        variants={slideDown} 
        initial="hidden" 
        animate="visible" 
        custom={5}
        className="rounded-xl sm:rounded-2xl bg-[#0E1513] px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between shadow-inner mt-2.5 sm:mt-4"
      >
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="h-6 w-6 sm:h-7 sm:w-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
            <Ruler className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
            <span className="text-[11px] sm:text-xs text-zinc-400">Calculated BMR:</span>
            <span className="text-xs sm:text-sm font-semibold font-mono text-white">{bmr} kcal / day</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowFormulaExplanation(!showFormulaExplanation)}
          className="text-xs text-emerald-400 hover:underline flex items-center gap-1 shrink-0 ml-2"
        >
          <span>Formula</span>
          {showFormulaExplanation ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </motion.div>

      {showFormulaExplanation && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl bg-[#0B1210] p-3 text-xs text-zinc-400 leading-relaxed border border-zinc-800/40"
        >
          Estimated using the clinically validated Mifflin-St Jeor formula (10 × wt + 6.25 × ht - 5 × age + sex constant), calculating the baseline energy needed to sustain life at rest.
        </motion.div>
      )}
    </motion.div>
  );
};

export default OnboardingBodyMetricsStep;
