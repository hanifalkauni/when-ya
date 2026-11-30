import { formatCountdown } from './date-utils';
import { simulateRoadmap } from './engine';
import type { GoalCategory, SimGoalInput } from './types';

export type OutcomeFrequency = 'monthly' | 'one_time';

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
  amount: number;
}

export interface LocalOutcome {
  id: string;
  title: string;
  type: 'expense' | 'goal';
  frequency?: OutcomeFrequency;
  goalId?: string;
  amount: number;
}

export interface OutcomeWithPercent extends LocalOutcome {
  frequency: OutcomeFrequency;
  percentOfIncome: number;
  goalTitle?: string;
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
  goalBudgetMap: Record<string, number>;
  goalOneTimeMap: Record<string, number>;
}

function calcPercent(amount: number, totalIncome: number): number {
  if (totalIncome <= 0 || amount <= 0) return 0;
  return Math.round((amount / totalIncome) * 1000) / 10;
}

export function computeLocalPlanSummary(params: {
  goals: LocalGoal[];
  incomes: LocalIncome[];
  outcomes: LocalOutcome[];
  todayIso: string;
}): LocalPlanSummary {
  const { goals, incomes, outcomes, todayIso } = params;

  const totalIncome = incomes.reduce((sum, inc) => sum + Math.max(0, Math.round(inc.amount)), 0);
  const goalMap = new Map(goals.map((g) => [g.id, g]));

  let totalMonthlyExpenseOutcome = 0;
  let totalOneTimeExpenseOutcome = 0;
  let totalGoalOutcome = 0;
  let totalMonthlyOutcome = 0;
  let totalOneTimeOutcome = 0;
  const goalBudgetMap: Record<string, number> = {};
  const goalOneTimeMap: Record<string, number> = {};

  const outcomesWithPercent: OutcomeWithPercent[] = outcomes.map((item) => {
    const safeAmount = Math.max(0, Math.round(item.amount));
    const frequency: OutcomeFrequency = item.frequency ?? 'monthly';
    const linkedGoal = item.type === 'goal' && item.goalId ? goalMap.get(item.goalId) : undefined;

    if (frequency === 'one_time') {
      totalOneTimeOutcome += safeAmount;
    } else {
      totalMonthlyOutcome += safeAmount;
    }

    if (item.type === 'goal' && linkedGoal) {
      totalGoalOutcome += safeAmount;
      if (frequency === 'one_time') {
        goalOneTimeMap[linkedGoal.id] = (goalOneTimeMap[linkedGoal.id] ?? 0) + safeAmount;
      } else {
        goalBudgetMap[linkedGoal.id] = (goalBudgetMap[linkedGoal.id] ?? 0) + safeAmount;
      }
    } else if (frequency === 'one_time') {
      totalOneTimeExpenseOutcome += safeAmount;
    } else {
      totalMonthlyExpenseOutcome += safeAmount;
    }

    return {
      ...item,
      frequency,
      amount: safeAmount,
      percentOfIncome: calcPercent(safeAmount, totalIncome),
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
      lumpSums:
        oneTimeBudget > 0
          ? [{ monthOffset: 1, amount: oneTimeBudget, recurrence: 'once' }]
          : [],
    });

    const simGoal = sim.goals[0]!;
    const remainingAmount = Math.max(0, goal.targetAmount - goal.currentBalance);
    const monthsNeeded = simGoal.unreachableHorizon ? null : sim.totalMonthsSimulated;

    estimatedGoals.push({
      goal,
      monthlyBudget,
      oneTimeBudget,
      percentOfIncome: calcPercent(monthlyBudget + oneTimeBudget, totalIncome),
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
    goalBudgetMap,
    goalOneTimeMap,
  };
}
