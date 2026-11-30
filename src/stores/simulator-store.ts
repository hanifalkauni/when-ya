'use client';

import { create } from 'zustand';
import type { LumpSumEvent } from '@/lib/finance';

export interface CutPreset {
  id: string;
  label: string;
  monthlySaving: number;
}

export const DISCRETIONARY_CUT_PRESETS: CutPreset[] = [
  { id: 'cook-home', label: 'Cook 2x more/week', monthlySaving: 600_000 },
  { id: 'pause-subs', label: 'Pause 2 subscriptions', monthlySaving: 250_000 },
  { id: 'coffee-date', label: 'Home coffee mornings', monthlySaving: 450_000 },
  { id: 'ride-share', label: 'Transit instead of ride-hail', monthlySaving: 500_000 },
];

export interface SimulatorState {
  isOpen: boolean;
  monthlyDelta: number;
  yieldOverrideBps: number | null;
  activeCutPresetIds: string[];
  lumpSums: LumpSumEvent[];
  selectedGoalId: string | 'all';
  open: (goalId?: string | 'all') => void;
  close: () => void;
  reset: () => void;
  setMonthlyDelta: (delta: number) => void;
  setYieldOverrideBps: (bps: number | null) => void;
  toggleCutPreset: (presetId: string) => void;
  addLumpSum: (event: LumpSumEvent) => void;
  removeLumpSum: (index: number) => void;
  setSelectedGoalId: (goalId: string | 'all') => void;
}

export const useSimulatorStore = create<SimulatorState>((set) => ({
  isOpen: false,
  monthlyDelta: 0,
  yieldOverrideBps: null,
  activeCutPresetIds: [],
  lumpSums: [],
  selectedGoalId: 'all',

  open: (goalId = 'all') => set({ isOpen: true, selectedGoalId: goalId }),
  close: () => set({ isOpen: false }),
  reset: () =>
    set({
      monthlyDelta: 0,
      yieldOverrideBps: null,
      activeCutPresetIds: [],
      lumpSums: [],
    }),
  setMonthlyDelta: (monthlyDelta) => set({ monthlyDelta }),
  setYieldOverrideBps: (yieldOverrideBps) => set({ yieldOverrideBps }),
  toggleCutPreset: (presetId) =>
    set((state) => {
      const exists = state.activeCutPresetIds.includes(presetId);
      return {
        activeCutPresetIds: exists
          ? state.activeCutPresetIds.filter((id) => id !== presetId)
          : [...state.activeCutPresetIds, presetId],
      };
    }),
  addLumpSum: (event) =>
    set((state) => ({ lumpSums: [...state.lumpSums, event] })),
  removeLumpSum: (index) =>
    set((state) => ({
      lumpSums: state.lumpSums.filter((_, i) => i !== index),
    })),
  setSelectedGoalId: (selectedGoalId) => set({ selectedGoalId }),
}));

export function getPresetMonthlyBonus(activeIds: string[]): number {
  return DISCRETIONARY_CUT_PRESETS.filter((p) => activeIds.includes(p.id)).reduce(
    (sum, p) => sum + p.monthlySaving,
    0
  );
}
