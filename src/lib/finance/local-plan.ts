import { diffDaysUtc, formatCountdown } from './date-utils';
import { simulateRoadmap } from './engine';
import type { GoalCategory, LumpSumEvent, SimGoalInput } from './types';

export type OutcomeFrequency = 'monthly' | 'one_time';
export type IncomeFrequency = 'monthly' | 'annual';
export type OutcomeValueMode = 'nominal' | 'percent';
export type CopyListMode = 'append' | 'replace';

export interface LocalGoal {
  id: string;
  title: string;
  category: GoalCategory;
  targetAmount: number;
  currentBalance: number;
  expectedAnnualYieldBps: number;
}

export interface LocalIncome {
  id: string;
  source: string;
  frequency?: IncomeFrequency;
  amount: number;
}

export interface IncomeWithMonthly extends LocalIncome {
  frequency: IncomeFrequency;
  monthlyEquivalent: number;
  sharePercent: number;
}

export interface LocalOutcome {
  id: string;
  title: string;
  type: 'expense' | 'goal';
  frequency?: OutcomeFrequency;
  installmentMonths?: number;
  valueMode?: OutcomeValueMode;
  percent?: number;
  goalId?: string;
  amount: number;
  enabled?: boolean;
}

export interface OutcomeWithPercent extends LocalOutcome {
  frequency: OutcomeFrequency;
  installmentMonths: number;
  totalAmount: number;
  valueMode: OutcomeValueMode;
  percent?: number;
  percentOfIncome: number;
  goalTitle?: string;
  enabled: boolean;
}

export interface EstimatedLocalGoal {
  goal: LocalGoal;
  monthlyBudget: number;
  oneTimeBudget: number;
  percentOfIncome: number;
  remainingAmount: number;
  progressPct: number;
  completedDateIso: string | null;
  monthsNeeded: number | null;
  countdownLabel: string;
  totalYieldEarned: number;
  unreachableHorizon: boolean;
  alreadyCompleted: boolean;
}

export interface LocalPlanSummary {
  totalIncome: number;
  totalMonthlyIncome: number;
  totalAnnualIncome: number;
  totalAnnualIncomeMonthlyEquivalent: number;
  incomesWithMonthly: IncomeWithMonthly[];
  totalExpenseOutcome: number;
  totalMonthlyExpenseOutcome: number;
  totalOneTimeExpenseOutcome: number;
  totalGoalOutcome: number;
  totalMonthlyOutcome: number;
  totalOneTimeOutcome: number;
  totalOutcome: number;
  remainingCashflow: number;
  recurringRemainingCashflow: number;
  outcomePercentOfIncome: number;
  goalPercentOfIncome: number;
  expensePercentOfIncome: number;
  monthlyExpensePercentOfIncome: number;
  oneTimeExpensePercentOfIncome: number;
  oneTimePercentOfIncome: number;
  isOverBudget: boolean;
  outcomesWithPercent: OutcomeWithPercent[];
  estimatedGoals: EstimatedLocalGoal[];
  unbudgetedGoalCount: number;
  inactiveOutcomeCount: number;
  goalBudgetMap: Record<string, number>;
  goalOneTimeMap: Record<string, number>;
}

function calcPercent(amount: number, totalIncome: number): number {
  if (totalIncome <= 0 || amount <= 0) return 0;
  return Math.round((amount / totalIncome) * 1000) / 10;
}

export function resolveOutcomeAmount(item: LocalOutcome, totalIncome: number): number {
  if (
    item.valueMode === 'percent' &&
    typeof item.percent === 'number' &&
    Number.isFinite(item.percent)
  ) {
    if (totalIncome <= 0) return 0;
    return Math.max(0, Math.round((totalIncome * Math.max(0, item.percent)) / 100));
  }
  return Math.max(0, Math.round(item.amount));
}

export function mergeCopiedPlanItems<T extends { id: string }>(
  target: T[],
  source: T[],
  mode: CopyListMode,
  createId: () => string
): T[] {
  const cloned = source.map((item) => ({
    ...item,
    id: createId(),
  }));
  return mode === 'replace' ? cloned : [...target, ...cloned];
}

export function computeLocalPlanSummary(params: {
  goals: LocalGoal[];
  incomes: LocalIncome[];
  outcomes: LocalOutcome[];
  todayIso: string;
}): LocalPlanSummary {
  const { goals, incomes, outcomes, todayIso } = params;

  let totalMonthlyIncome = 0;
  let totalAnnualIncome = 0;
  let totalAnnualIncomeMonthlyEquivalent = 0;

  const baseIncomes = incomes.map((inc) => {
    const frequency: IncomeFrequency = inc.frequency ?? 'monthly';
    const safeAmount = Math.max(0, Math.round(inc.amount));
    const monthlyEquivalent =
      frequency === 'annual' ? Math.round(safeAmount / 12) : safeAmount;

    if (frequency === 'annual') {
      totalAnnualIncome += safeAmount;
      totalAnnualIncomeMonthlyEquivalent += monthlyEquivalent;
    } else {
      totalMonthlyIncome += safeAmount;
    }

    return {
      ...inc,
      frequency,
      amount: safeAmount,
      monthlyEquivalent,
    };
  });

  const totalIncome = totalMonthlyIncome + totalAnnualIncomeMonthlyEquivalent;
  const incomesWithMonthly: IncomeWithMonthly[] = baseIncomes.map((inc) => ({
    ...inc,
    sharePercent: calcPercent(inc.monthlyEquivalent, totalIncome),
  }));

  const goalMap = new Map(goals.map((g) => [g.id, g]));

  let totalMonthlyExpenseOutcome = 0;
  let totalOneTimeExpenseOutcome = 0;
  let totalGoalOutcome = 0;
  let totalMonthlyOutcome = 0;
  let totalOneTimeOutcome = 0;
  let inactiveOutcomeCount = 0;
  const goalBudgetMap: Record<string, number> = {};
  const goalOneTimeMap: Record<string, number> = {};
  const goalOneTimeMonthlyMap: Record<string, number> = {};
  const goalLumpSumsMap: Record<string, LumpSumEvent[]> = {};

  const outcomesWithPercent: OutcomeWithPercent[] = outcomes.map((item) => {
    const enabled = item.enabled !== false;
    const valueMode: OutcomeValueMode = item.valueMode ?? 'nominal';
    const normalizedPercent =
      valueMode === 'percent' && typeof item.percent === 'number' && Number.isFinite(item.percent)
        ? Math.max(0, Math.round(item.percent * 100) / 100)
        : undefined;
    const frequency: OutcomeFrequency = item.frequency ?? 'monthly';
    const installmentMonths =
      frequency === 'one_time'
        ? Math.max(1, Math.min(120, Math.round(item.installmentMonths ?? 1)))
        : 1;
    const totalAmount = resolveOutcomeAmount(item, totalIncome);
    const monthlyImpact =
      frequency === 'one_time' && installmentMonths > 1
        ? Math.round(totalAmount / installmentMonths)
        : totalAmount;
    const linkedGoal = item.type === 'goal' && item.goalId ? goalMap.get(item.goalId) : undefined;

    if (!enabled) {
      inactiveOutcomeCount++;
    } else {
      if (frequency === 'one_time') {
        totalOneTimeOutcome += monthlyImpact;
      } else {
        totalMonthlyOutcome += monthlyImpact;
      }

      if (item.type === 'goal' && linkedGoal) {
        totalGoalOutcome += monthlyImpact;
        if (frequency === 'one_time') {
          goalOneTimeMap[linkedGoal.id] = (goalOneTimeMap[linkedGoal.id] ?? 0) + totalAmount;
          goalOneTimeMonthlyMap[linkedGoal.id] =
            (goalOneTimeMonthlyMap[linkedGoal.id] ?? 0) + monthlyImpact;
          const events = goalLumpSumsMap[linkedGoal.id] ?? [];
          for (let m = 1; m <= installmentMonths; m++) {
            const chunk =
              m === installmentMonths
                ? Math.max(0, totalAmount - monthlyImpact * (installmentMonths - 1))
                : monthlyImpact;
            if (chunk > 0) {
              events.push({ monthOffset: m, amount: chunk, recurrence: 'once' });
            }
          }
          goalLumpSumsMap[linkedGoal.id] = events;
        } else {
          goalBudgetMap[linkedGoal.id] = (goalBudgetMap[linkedGoal.id] ?? 0) + monthlyImpact;
        }
      } else if (frequency === 'one_time') {
        totalOneTimeExpenseOutcome += monthlyImpact;
      } else {
        totalMonthlyExpenseOutcome += monthlyImpact;
      }
    }

    return {
      ...item,
      enabled,
      frequency,
      installmentMonths,
      totalAmount,
      valueMode,
      percent: normalizedPercent,
      amount: monthlyImpact,
      percentOfIncome: calcPercent(monthlyImpact, totalIncome),
      goalTitle: linkedGoal?.title,
    };
  });

  const totalExpenseOutcome = totalMonthlyExpenseOutcome + totalOneTimeExpenseOutcome;
  const totalOutcome = totalMonthlyOutcome + totalOneTimeOutcome;
  const remainingCashflow = totalIncome - totalOutcome;
  const recurringRemainingCashflow = totalIncome - totalMonthlyOutcome;

  const estimatedGoals: EstimatedLocalGoal[] = [];
  let unbudgetedGoalCount = 0;

  for (const goal of goals) {
    const monthlyBudget = goalBudgetMap[goal.id] ?? 0;
    const oneTimeBudget = goalOneTimeMap[goal.id] ?? 0;

    if (monthlyBudget <= 0 && oneTimeBudget <= 0) {
      unbudgetedGoalCount++;
      continue;
    }

    const simInput: SimGoalInput = {
      id: goal.id,
      title: goal.title,
      category: goal.category,
      priorityRank: 1,
      targetAmount: Math.max(1, Math.round(goal.targetAmount)),
      currentBalance: Math.max(0, Math.round(goal.currentBalance)),
      expectedAnnualYieldBps: Math.max(0, Math.round(goal.expectedAnnualYieldBps)),
      weightBps: 10_000,
      milestones: [],
    };

    const sim = simulateRoadmap([simInput], {
      startDate: todayIso,
      monthlyCapacity: monthlyBudget,
      mode: 'waterfall',
      overflowStrategy: 'proportional',
      inflationEnabled: false,
      inflationRateBps: 0,
      lumpSums: goalLumpSumsMap[goal.id] ?? [],
    });

    const simGoal = sim.goals[0]!;
    const remainingAmount = Math.max(0, goal.targetAmount - goal.currentBalance);
    const monthsNeeded = simGoal.unreachableHorizon ? null : sim.totalMonthsSimulated;
    const oneTimeMonthlyBudget = goalOneTimeMonthlyMap[goal.id] ?? 0;

    estimatedGoals.push({
      goal,
      monthlyBudget,
      oneTimeBudget,
      percentOfIncome: calcPercent(monthlyBudget + oneTimeMonthlyBudget, totalIncome),
      remainingAmount,
      progressPct: simGoal.progressPct,
      completedDateIso: simGoal.completedDateIso,
      monthsNeeded,
      countdownLabel: simGoal.alreadyCompleted
        ? 'Achieved'
        : formatCountdown(simGoal.completedDateIso, todayIso),
      totalYieldEarned: simGoal.totalYieldEarned,
      unreachableHorizon: simGoal.unreachableHorizon,
      alreadyCompleted: simGoal.alreadyCompleted,
    });
  }

  return {
    totalIncome,
    totalMonthlyIncome,
    totalAnnualIncome,
    totalAnnualIncomeMonthlyEquivalent,
    incomesWithMonthly,
    totalExpenseOutcome,
    totalMonthlyExpenseOutcome,
    totalOneTimeExpenseOutcome,
    totalGoalOutcome,
    totalMonthlyOutcome,
    totalOneTimeOutcome,
    totalOutcome,
    remainingCashflow,
    recurringRemainingCashflow,
    outcomePercentOfIncome: calcPercent(totalOutcome, totalIncome),
    goalPercentOfIncome: calcPercent(totalGoalOutcome, totalIncome),
    expensePercentOfIncome: calcPercent(totalExpenseOutcome, totalIncome),
    monthlyExpensePercentOfIncome: calcPercent(totalMonthlyExpenseOutcome, totalIncome),
    oneTimeExpensePercentOfIncome: calcPercent(totalOneTimeExpenseOutcome, totalIncome),
    oneTimePercentOfIncome: calcPercent(totalOneTimeOutcome, totalIncome),
    isOverBudget: totalIncome > 0 ? totalOutcome > totalIncome : totalOutcome > 0,
    outcomesWithPercent,
    estimatedGoals,
    unbudgetedGoalCount,
    inactiveOutcomeCount,
    goalBudgetMap,
    goalOneTimeMap,
  };
}

export interface LocalScenarioPlan {
  id: string;
  name: string;
  incomes: LocalIncome[];
  outcomes: LocalOutcome[];
}

export interface EvaluatedScenarioPlan {
  plan: LocalScenarioPlan;
  summary: LocalPlanSummary;
}

export interface GoalComparisonCell {
  planId: string;
  planName: string;
  isBudgeted: boolean;
  monthlyBudget: number;
  oneTimeBudget: number;
  percentOfIncome: number;
  completedDateIso: string | null;
  monthsNeeded: number | null;
  countdownLabel: string;
  alreadyCompleted: boolean;
  unreachableHorizon: boolean;
  isFastest: boolean;
  daysFasterThanSlowest: number | null;
  isOverBudget: boolean;
}

export interface GoalComparisonRow {
  goal: LocalGoal;
  fastestPlanId: string | null;
  cells: GoalComparisonCell[];
}

export interface MultiPlanComparison {
  evaluatedPlans: EvaluatedScenarioPlan[];
  goalRows: GoalComparisonRow[];
  bestOverallPlanId: string | null;
}

/**
 * Evaluates multiple income/outcome scenario plans against the same set of
 * financial goals and compares goal completion timelines side-by-side.
 */
export function compareLocalPlans(params: {
  goals: LocalGoal[];
  plans: LocalScenarioPlan[];
  todayIso: string;
}): MultiPlanComparison {
  const { goals, plans, todayIso } = params;

  const evaluatedPlans: EvaluatedScenarioPlan[] = plans.map((plan) => ({
    plan,
    summary: computeLocalPlanSummary({
      goals,
      incomes: plan.incomes,
      outcomes: plan.outcomes,
      todayIso,
    }),
  }));

  const fastestWinsByPlan = new Map<string, number>();
  const achievableCountByPlan = new Map<string, number>();
  for (const ep of evaluatedPlans) {
    fastestWinsByPlan.set(ep.plan.id, 0);
    achievableCountByPlan.set(ep.plan.id, 0);
  }

  const goalRows: GoalComparisonRow[] = goals.map((goal) => {
    const rawCells = evaluatedPlans.map((ep) => {
      const est = ep.summary.estimatedGoals.find((g) => g.goal.id === goal.id);
      if (!est) {
        return {
          planId: ep.plan.id,
          planName: ep.plan.name,
          isBudgeted: false,
          monthlyBudget: 0,
          oneTimeBudget: 0,
          percentOfIncome: 0,
          completedDateIso: null,
          monthsNeeded: null,
          countdownLabel: 'Tidak di-budget',
          alreadyCompleted: false,
          unreachableHorizon: false,
          isOverBudget: ep.summary.isOverBudget,
          durationDays: null as number | null,
        };
      }

      const isFiniteAchievable =
        est.alreadyCompleted || (!est.unreachableHorizon && est.completedDateIso !== null);
      const durationDays = isFiniteAchievable
        ? est.alreadyCompleted
          ? 0
          : Math.max(0, diffDaysUtc(est.completedDateIso!, todayIso))
        : null;

      if (isFiniteAchievable) {
        achievableCountByPlan.set(
          ep.plan.id,
          (achievableCountByPlan.get(ep.plan.id) ?? 0) + 1
        );
      }

      return {
        planId: ep.plan.id,
        planName: ep.plan.name,
        isBudgeted: true,
        monthlyBudget: est.monthlyBudget,
        oneTimeBudget: est.oneTimeBudget,
        percentOfIncome: est.percentOfIncome,
        completedDateIso: est.completedDateIso,
        monthsNeeded: est.monthsNeeded,
        countdownLabel: est.countdownLabel,
        alreadyCompleted: est.alreadyCompleted,
        unreachableHorizon: est.unreachableHorizon,
        isOverBudget: ep.summary.isOverBudget,
        durationDays,
      };
    });

    const finiteCandidates = rawCells.filter(
      (cell): cell is typeof cell & { durationDays: number } => cell.durationDays !== null
    );

    let minDays: number | null = null;
    let maxDays: number | null = null;
    let fastestPlanId: string | null = null;

    if (finiteCandidates.length > 0) {
      minDays = Math.min(...finiteCandidates.map((c) => c.durationDays));
      maxDays = Math.max(...finiteCandidates.map((c) => c.durationDays));

      const sortedFastest = [...finiteCandidates].sort((a, b) => {
        if (a.durationDays !== b.durationDays) return a.durationDays - b.durationDays;
        if (a.isOverBudget !== b.isOverBudget) return a.isOverBudget ? 1 : -1;
        return 0;
      });
      fastestPlanId = sortedFastest[0]!.planId;

      for (const candidate of finiteCandidates) {
        if (candidate.durationDays === minDays) {
          fastestWinsByPlan.set(
            candidate.planId,
            (fastestWinsByPlan.get(candidate.planId) ?? 0) + 1
          );
        }
      }
    }

    const cells: GoalComparisonCell[] = rawCells.map(({ durationDays, ...rest }) => {
      const isFastest = minDays !== null && durationDays !== null && durationDays === minDays;
      const daysFasterThanSlowest =
        durationDays !== null && maxDays !== null && maxDays > durationDays
          ? maxDays - durationDays
          : null;

      return {
        ...rest,
        isFastest,
        daysFasterThanSlowest,
      };
    });

    return {
      goal,
      fastestPlanId,
      cells,
    };
  });

  let bestOverallPlanId: string | null = null;
  if (evaluatedPlans.length > 0) {
    const activePlans = evaluatedPlans.filter(
      (ep) => ep.plan.incomes.length > 0 || ep.plan.outcomes.length > 0
    );
    const pool = activePlans.length > 0 ? activePlans : evaluatedPlans;
    const healthyPool = pool.filter((ep) => !ep.summary.isOverBudget);
    const rankedPool = healthyPool.length > 0 ? healthyPool : pool;

    const sortedPlans = [...rankedPool].sort((a, b) => {
      const aAchieve = achievableCountByPlan.get(a.plan.id) ?? 0;
      const bAchieve = achievableCountByPlan.get(b.plan.id) ?? 0;
      if (aAchieve !== bAchieve) return bAchieve - aAchieve;

      const aWins = fastestWinsByPlan.get(a.plan.id) ?? 0;
      const bWins = fastestWinsByPlan.get(b.plan.id) ?? 0;
      if (aWins !== bWins) return bWins - aWins;

      if (a.summary.recurringRemainingCashflow !== b.summary.recurringRemainingCashflow) {
        return b.summary.recurringRemainingCashflow - a.summary.recurringRemainingCashflow;
      }

      return b.summary.remainingCashflow - a.summary.remainingCashflow;
    });

    bestOverallPlanId = sortedPlans[0]?.plan.id ?? null;
  }

  return {
    evaluatedPlans,
    goalRows,
    bestOverallPlanId,
  };
}
