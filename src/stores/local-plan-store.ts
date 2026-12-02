'use client';

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  mergeCopiedPlanItems,
  type CopyListMode,
  type LocalGoal,
  type LocalIncome,
  type LocalOutcome,
  type LocalScenarioPlan,
} from '@/lib/finance/local-plan';

export const LOCAL_PLAN_STORAGE_KEY = 'when-ya:local-plan:v1';

interface LocalPlanPersistedData {
  goals: LocalGoal[];
  plans: LocalScenarioPlan[];
}

export interface LocalPlanState extends LocalPlanPersistedData {
  hasHydrated: boolean;

  addGoal: (input: Omit<LocalGoal, 'id'>) => string;
  updateGoal: (id: string, patch: Partial<Omit<LocalGoal, 'id'>>) => void;
  removeGoal: (id: string) => void;

  addPlan: (name?: string) => string;
  duplicatePlan: (planId: string) => string | null;
  renamePlan: (planId: string, name: string) => void;
  removePlan: (planId: string) => void;

  addIncome: (planId: string, input: Omit<LocalIncome, 'id'>) => void;
  updateIncome: (
    planId: string,
    incomeId: string,
    patch: Partial<Omit<LocalIncome, 'id'>>
  ) => void;
  removeIncome: (planId: string, incomeId: string) => void;

  addOutcome: (planId: string, input: Omit<LocalOutcome, 'id'>) => void;
  updateOutcome: (
    planId: string,
    outcomeId: string,
    patch: Partial<Omit<LocalOutcome, 'id'>>
  ) => void;
  removeOutcome: (planId: string, outcomeId: string) => void;
  toggleOutcomeEnabled: (planId: string, outcomeId: string) => void;
  upsertGoalOutcome: (planId: string, goalId: string, monthlyAmount: number) => void;
  copyIncomesFromPlan: (
    targetPlanId: string,
    sourcePlanId: string,
    mode: CopyListMode
  ) => number;
  copyOutcomesFromPlan: (
    targetPlanId: string,
    sourcePlanId: string,
    mode: CopyListMode
  ) => number;

  resetSample: () => void;
  clearAll: () => void;
  setHasHydrated: (hydrated: boolean) => void;
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function getDefaultGoals(): LocalGoal[] {
  return [
    {
      id: 'goal-emergency',
      title: 'Dana Darurat 6 Bulan',
      category: 'emergency',
      targetAmount: 60_000_000,
      currentBalance: 15_000_000,
      expectedAnnualYieldBps: 450,
    },
    {
      id: 'goal-house',
      title: 'DP Rumah Pertama',
      category: 'housing',
      targetAmount: 150_000_000,
      currentBalance: 25_000_000,
      expectedAnnualYieldBps: 600,
    },
  ];
}

function getDefaultPlans(): LocalScenarioPlan[] {
  return [
    {
      id: 'plan-normal',
      name: 'Plan A — Normal / Santai',
      incomes: [
        {
          id: 'inc-a-1',
          source: 'Gaji Utama',
          amount: 15_000_000,
        },
      ],
      outcomes: [
        {
          id: 'out-a-1',
          title: 'Biaya Hidup & Kost',
          type: 'expense',
          frequency: 'monthly',
          amount: 6_500_000,
        },
        {
          id: 'out-a-2',
          title: 'Cicilan CC / Paylater Bulan Ini',
          type: 'expense',
          frequency: 'one_time',
          amount: 1_500_000,
        },
        {
          id: 'out-a-3',
          title: 'Nabung Dana Darurat',
          type: 'goal',
          frequency: 'monthly',
          goalId: 'goal-emergency',
          amount: 2_000_000,
        },
        {
          id: 'out-a-4',
          title: 'Cicil DP Rumah',
          type: 'goal',
          frequency: 'monthly',
          goalId: 'goal-house',
          amount: 2_500_000,
        },
      ],
    },
    {
      id: 'plan-agresif',
      name: 'Plan B — Agresif + Side Hustle',
      incomes: [
        {
          id: 'inc-b-1',
          source: 'Gaji Utama',
          amount: 15_000_000,
        },
        {
          id: 'inc-b-2',
          source: 'Freelance / Proyek Sampingan',
          amount: 5_000_000,
        },
      ],
      outcomes: [
        {
          id: 'out-b-1',
          title: 'Biaya Hidup Hemat',
          type: 'expense',
          frequency: 'monthly',
          amount: 5_500_000,
        },
        {
          id: 'out-b-2',
          title: 'Lunasi CC / Paylater Bulan Ini',
          type: 'expense',
          frequency: 'one_time',
          amount: 1_500_000,
        },
        {
          id: 'out-b-3',
          title: 'Nabung Dana Darurat',
          type: 'goal',
          frequency: 'monthly',
          goalId: 'goal-emergency',
          amount: 4_000_000,
        },
        {
          id: 'out-b-4',
          title: 'Top-Up Awal Dana Darurat',
          type: 'goal',
          frequency: 'one_time',
          goalId: 'goal-emergency',
          amount: 2_000_000,
        },
        {
          id: 'out-b-5',
          title: 'Cicil DP Rumah',
          type: 'goal',
          frequency: 'monthly',
          goalId: 'goal-house',
          amount: 5_500_000,
        },
      ],
    },
  ];
}

function createDefaultPersistedData(): LocalPlanPersistedData {
  return {
    goals: getDefaultGoals(),
    plans: getDefaultPlans(),
  };
}

function nextPlanLetter(existingCount: number): string {
  const code = 65 + (existingCount % 26);
  const suffix = existingCount >= 26 ? ` ${Math.floor(existingCount / 26) + 1}` : '';
  return `Plan ${String.fromCharCode(code)}${suffix}`;
}

export const useLocalPlanStore = create<LocalPlanState>()(
  persist(
    (set, get) => ({
      ...createDefaultPersistedData(),
      hasHydrated: false,

      addGoal: (input) => {
        const id = makeId('goal');
        set((state) => ({
          goals: [...state.goals, { ...input, id }],
        }));
        return id;
      },

      updateGoal: (id, patch) => {
        set((state) => ({
          goals: state.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
        }));
      },

      removeGoal: (id) => {
        set((state) => ({
          goals: state.goals.filter((g) => g.id !== id),
          plans: state.plans.map((plan) => ({
            ...plan,
            outcomes: plan.outcomes.filter(
              (o) => !(o.type === 'goal' && o.goalId === id)
            ),
          })),
        }));
      },

      addPlan: (name) => {
        const id = makeId('plan');
        const resolvedName =
          name && name.trim().length > 0
            ? name.trim()
            : nextPlanLetter(get().plans.length);
        set((state) => ({
          plans: [
            ...state.plans,
            {
              id,
              name: resolvedName,
              incomes: [],
              outcomes: [],
            },
          ],
        }));
        return id;
      },

      duplicatePlan: (planId) => {
        const source = get().plans.find((p) => p.id === planId);
        if (!source) return null;
        const id = makeId('plan');
        const cloned: LocalScenarioPlan = {
          id,
          name: `${source.name} (Salinan)`,
          incomes: source.incomes.map((inc) => ({
            ...inc,
            id: makeId('inc'),
          })),
          outcomes: source.outcomes.map((out) => ({
            ...out,
            id: makeId('out'),
          })),
        };
        set((state) => ({
          plans: [...state.plans, cloned],
        }));
        return id;
      },

      renamePlan: (planId, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((state) => ({
          plans: state.plans.map((p) =>
            p.id === planId ? { ...p, name: trimmed } : p
          ),
        }));
      },

      removePlan: (planId) => {
        set((state) => {
          if (state.plans.length <= 1) return state;
          return {
            plans: state.plans.filter((p) => p.id !== planId),
          };
        });
      },

      addIncome: (planId, input) => {
        const id = makeId('inc');
        const normalized: LocalIncome = {
          ...input,
          frequency: input.frequency ?? 'monthly',
          id,
        };
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === planId
              ? { ...plan, incomes: [...plan.incomes, normalized] }
              : plan
          ),
        }));
      },

      updateIncome: (planId, incomeId, patch) => {
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === planId
              ? {
                  ...plan,
                  incomes: plan.incomes.map((inc) =>
                    inc.id === incomeId ? { ...inc, ...patch } : inc
                  ),
                }
              : plan
          ),
        }));
      },

      removeIncome: (planId, incomeId) => {
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === planId
              ? {
                  ...plan,
                  incomes: plan.incomes.filter((inc) => inc.id !== incomeId),
                }
              : plan
          ),
        }));
      },

      addOutcome: (planId, input) => {
        const id = makeId('out');
        const frequency = input.frequency ?? 'monthly';
        const valueMode = input.valueMode ?? 'nominal';
        const normalized: LocalOutcome = {
          ...input,
          frequency,
          installmentMonths:
            frequency === 'one_time'
              ? Math.max(1, Math.min(120, Math.round(input.installmentMonths ?? 1)))
              : undefined,
          valueMode,
          percent: valueMode === 'percent' ? input.percent : undefined,
          enabled: input.enabled ?? true,
          id,
        };
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === planId
              ? { ...plan, outcomes: [...plan.outcomes, normalized] }
              : plan
          ),
        }));
      },

      updateOutcome: (planId, outcomeId, patch) => {
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === planId
              ? {
                  ...plan,
                  outcomes: plan.outcomes.map((out) =>
                    out.id === outcomeId ? { ...out, ...patch } : out
                  ),
                }
              : plan
          ),
        }));
      },

      removeOutcome: (planId, outcomeId) => {
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === planId
              ? {
                  ...plan,
                  outcomes: plan.outcomes.filter((out) => out.id !== outcomeId),
                }
              : plan
          ),
        }));
      },

      toggleOutcomeEnabled: (planId, outcomeId) => {
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === planId
              ? {
                  ...plan,
                  outcomes: plan.outcomes.map((out) =>
                    out.id === outcomeId
                      ? { ...out, enabled: out.enabled === false }
                      : out
                  ),
                }
              : plan
          ),
        }));
      },

      upsertGoalOutcome: (planId, goalId, monthlyAmount) => {
        const goal = get().goals.find((g) => g.id === goalId);
        const goalTitle = goal?.title ?? 'Target Financial Goal';
        const safeAmount = Math.max(0, Math.round(monthlyAmount));

        set((state) => ({
          plans: state.plans.map((plan) => {
            if (plan.id !== planId) return plan;
            const existingIndex = plan.outcomes.findIndex(
              (o) =>
                o.type === 'goal' &&
                o.goalId === goalId &&
                (o.frequency ?? 'monthly') === 'monthly'
            );

            if (existingIndex >= 0) {
              return {
                ...plan,
                outcomes: plan.outcomes.map((o, idx) =>
                  idx === existingIndex
                    ? {
                        ...o,
                        amount: safeAmount,
                        frequency: 'monthly',
                        installmentMonths: undefined,
                        valueMode: 'nominal',
                        percent: undefined,
                        enabled: true,
                      }
                    : o
                ),
              };
            }

            return {
              ...plan,
              outcomes: [
                ...plan.outcomes,
                {
                  id: makeId('out'),
                  title: `Alokasi ${goalTitle}`,
                  type: 'goal',
                  frequency: 'monthly',
                  valueMode: 'nominal',
                  enabled: true,
                  goalId,
                  amount: safeAmount,
                },
              ],
            };
          }),
        }));
      },

      copyIncomesFromPlan: (targetPlanId, sourcePlanId, mode) => {
        if (targetPlanId === sourcePlanId) return 0;
        const { plans } = get();
        const sourcePlan = plans.find((p) => p.id === sourcePlanId);
        const targetPlan = plans.find((p) => p.id === targetPlanId);
        if (!sourcePlan || !targetPlan || sourcePlan.incomes.length === 0) return 0;
        const copiedCount = sourcePlan.incomes.length;
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === targetPlanId
              ? {
                  ...plan,
                  incomes: mergeCopiedPlanItems(
                    plan.incomes,
                    sourcePlan.incomes,
                    mode,
                    () => makeId('inc')
                  ),
                }
              : plan
          ),
        }));
        return copiedCount;
      },

      copyOutcomesFromPlan: (targetPlanId, sourcePlanId, mode) => {
        if (targetPlanId === sourcePlanId) return 0;
        const { plans } = get();
        const sourcePlan = plans.find((p) => p.id === sourcePlanId);
        const targetPlan = plans.find((p) => p.id === targetPlanId);
        if (!sourcePlan || !targetPlan || sourcePlan.outcomes.length === 0) return 0;
        const copiedCount = sourcePlan.outcomes.length;
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === targetPlanId
              ? {
                  ...plan,
                  outcomes: mergeCopiedPlanItems(
                    plan.outcomes,
                    sourcePlan.outcomes,
                    mode,
                    () => makeId('out')
                  ),
                }
              : plan
          ),
        }));
        return copiedCount;
      },

      resetSample: () => {
        set(createDefaultPersistedData());
      },

      clearAll: () => {
        set({
          goals: [],
          plans: [
            {
              id: makeId('plan'),
              name: 'Plan A',
              incomes: [],
              outcomes: [],
            },
          ],
        });
      },

      setHasHydrated: (hydrated) => {
        set({ hasHydrated: hydrated });
      },
    }),
    {
      name: LOCAL_PLAN_STORAGE_KEY,
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        goals: state.goals,
        plans: state.plans,
      }),
      migrate: (persistedState: unknown, version: number): LocalPlanPersistedData => {
        if (!persistedState || typeof persistedState !== 'object') {
          return createDefaultPersistedData();
        }
        const raw = persistedState as Record<string, unknown>;
        const goals = Array.isArray(raw.goals)
          ? (raw.goals as LocalGoal[])
          : getDefaultGoals();

        if (version < 2 || !Array.isArray(raw.plans)) {
          const incomes = Array.isArray(raw.incomes)
            ? (raw.incomes as LocalIncome[])
            : [];
          const outcomes = Array.isArray(raw.outcomes)
            ? (raw.outcomes as LocalOutcome[]).map((out) => ({
                ...out,
                frequency: out.frequency ?? ('monthly' as const),
              }))
            : [];
          return {
            goals,
            plans: [
              {
                id: 'plan-migrated-1',
                name: 'Plan A (Utama)',
                incomes,
                outcomes,
              },
            ],
          };
        }

        const plans = (raw.plans as LocalScenarioPlan[]).map((plan, idx) => ({
          id: typeof plan.id === 'string' && plan.id ? plan.id : makeId('plan'),
          name:
            typeof plan.name === 'string' && plan.name.trim()
              ? plan.name
              : nextPlanLetter(idx),
          incomes: Array.isArray(plan.incomes) ? plan.incomes : [],
          outcomes: Array.isArray(plan.outcomes)
            ? plan.outcomes.map((out) => ({
                ...out,
                frequency: out.frequency ?? ('monthly' as const),
              }))
            : [],
        }));

        if (plans.length === 0) {
          return {
            goals,
            plans: getDefaultPlans(),
          };
        }

        return { goals, plans };
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
