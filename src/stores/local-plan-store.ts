'use client';

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { LocalGoal, LocalIncome, LocalOutcome } from '@/lib/finance';

export interface LocalPlanState {
  goals: LocalGoal[];
  incomes: LocalIncome[];
  outcomes: LocalOutcome[];
  hasHydrated: boolean;

  setHasHydrated: (hydrated: boolean) => void;
  addGoal: (goal: Omit<LocalGoal, 'id'>) => string;
  updateGoal: (id: string, patch: Partial<Omit<LocalGoal, 'id'>>) => void;
  removeGoal: (id: string) => void;

  addIncome: (income: Omit<LocalIncome, 'id'>) => void;
  updateIncome: (id: string, patch: Partial<Omit<LocalIncome, 'id'>>) => void;
  removeIncome: (id: string) => void;

  addOutcome: (outcome: Omit<LocalOutcome, 'id'>) => void;
  updateOutcome: (id: string, patch: Partial<Omit<LocalOutcome, 'id'>>) => void;
  removeOutcome: (id: string) => void;
  upsertGoalOutcome: (goalId: string, amount: number) => void;

  resetSample: () => void;
  clearAll: () => void;
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function getInitialSampleData(): Pick<LocalPlanState, 'goals' | 'incomes' | 'outcomes'> {
  const g1 = 'local-goal-emergency';
  const g2 = 'local-goal-wedding';
  return {
    goals: [
      {
        id: g1,
        title: 'Dana Darurat (6 Bulan)',
        category: 'emergency',
        targetAmount: 30_000_000,
        currentBalance: 12_000_000,
        expectedAnnualYieldBps: 500,
      },
      {
        id: g2,
        title: 'Dana Nikah',
        category: 'wedding',
        targetAmount: 100_000_000,
        currentBalance: 15_000_000,
        expectedAnnualYieldBps: 525,
      },
    ],
    incomes: [
      { id: 'local-inc-1', source: 'Gaji Utama', amount: 12_000_000 },
      { id: 'local-inc-2', source: 'Freelance / Side Project', amount: 3_000_000 },
    ],
    outcomes: [
      {
        id: 'local-out-1',
        title: 'Kebutuhan Hidup & Kos',
        type: 'expense',
        frequency: 'monthly',
        amount: 5_000_000,
      },
      {
        id: 'local-out-2',
        title: 'Tagihan CC / PayLater Bulan Ini',
        type: 'expense',
        frequency: 'one_time',
        amount: 2_000_000,
      },
      {
        id: 'local-out-3',
        title: 'Dana Darurat (6 Bulan)',
        type: 'goal',
        frequency: 'monthly',
        goalId: g1,
        amount: 3_500_000,
      },
    ],
  };
}

export const useLocalPlanStore = create<LocalPlanState>()(
  persist(
    (set, get) => ({
      ...getInitialSampleData(),
      hasHydrated: false,

      setHasHydrated: (hasHydrated) => set({ hasHydrated }),

      addGoal: (goal) => {
        const id = makeId('goal');
        set((state) => ({
          goals: [...state.goals, { ...goal, id }],
        }));
        return id;
      },

      updateGoal: (id, patch) =>
        set((state) => ({
          goals: state.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
          outcomes:
            patch.title !== undefined
              ? state.outcomes.map((o) =>
                  o.type === 'goal' && o.goalId === id ? { ...o, title: patch.title! } : o
                )
              : state.outcomes,
        })),

      removeGoal: (id) =>
        set((state) => ({
          goals: state.goals.filter((g) => g.id !== id),
          outcomes: state.outcomes.filter((o) => !(o.type === 'goal' && o.goalId === id)),
        })),

      addIncome: (income) =>
        set((state) => ({
          incomes: [...state.incomes, { ...income, id: makeId('inc') }],
        })),

      updateIncome: (id, patch) =>
        set((state) => ({
          incomes: state.incomes.map((inc) => (inc.id === id ? { ...inc, ...patch } : inc)),
        })),

      removeIncome: (id) =>
        set((state) => ({
          incomes: state.incomes.filter((inc) => inc.id !== id),
        })),

      addOutcome: (outcome) =>
        set((state) => ({
          outcomes: [
            ...state.outcomes,
            {
              ...outcome,
              frequency: outcome.frequency ?? 'monthly',
              id: makeId('out'),
            },
          ],
        })),

      updateOutcome: (id, patch) =>
        set((state) => ({
          outcomes: state.outcomes.map((o) => (o.id === id ? { ...o, ...patch } : o)),
        })),

      removeOutcome: (id) =>
        set((state) => ({
          outcomes: state.outcomes.filter((o) => o.id !== id),
        })),

      upsertGoalOutcome: (goalId, amount) => {
        const goal = get().goals.find((g) => g.id === goalId);
        if (!goal) return;
        const safeAmount = Math.max(0, Math.round(amount));

        set((state) => {
          const matching = state.outcomes.filter(
            (o) =>
              o.type === 'goal' &&
              o.goalId === goalId &&
              (o.frequency ?? 'monthly') === 'monthly'
          );
          if (matching.length > 0) {
            const firstId = matching[0]!.id;
            return {
              outcomes: state.outcomes
                .filter(
                  (o) =>
                    !(
                      o.type === 'goal' &&
                      o.goalId === goalId &&
                      (o.frequency ?? 'monthly') === 'monthly' &&
                      o.id !== firstId
                    )
                )
                .map((o) =>
                  o.id === firstId
                    ? { ...o, title: goal.title, frequency: 'monthly', amount: safeAmount }
                    : o
                ),
            };
          }
          return {
            outcomes: [
              ...state.outcomes,
              {
                id: makeId('out'),
                title: goal.title,
                type: 'goal',
                frequency: 'monthly',
                goalId,
                amount: safeAmount,
              },
            ],
          };
        });
      },

      resetSample: () => set({ ...getInitialSampleData() }),
      clearAll: () => set({ goals: [], incomes: [], outcomes: [] }),
    }),
    {
      name: 'when-ya:local-plan:v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        goals: state.goals,
        incomes: state.incomes,
        outcomes: state.outcomes,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
