import { describe, expect, it } from 'vitest';
import {
  compareLocalPlans,
  computeLocalPlanSummary,
  type LocalGoal,
  type LocalIncome,
  type LocalOutcome,
  type LocalScenarioPlan,
} from '../index';

describe('Local Budget Planner Engine', () => {
  const goals: LocalGoal[] = [
    {
      id: 'g1',
      title: 'Dana Darurat',
      category: 'emergency',
      targetAmount: 30_000_000,
      currentBalance: 10_000_000,
      expectedAnnualYieldBps: 0,
    },
    {
      id: 'g2',
      title: 'Dana Nikah',
      category: 'wedding',
      targetAmount: 100_000_000,
      currentBalance: 0,
      expectedAnnualYieldBps: 500,
    },
  ];

  const incomes: LocalIncome[] = [
    { id: 'i1', source: 'Gaji Utama', amount: 12_000_000 },
    { id: 'i2', source: 'Freelance', amount: 3_000_000 },
  ];

  it('computes multiple income totals, outcome percentages, and excludes unbudgeted goals', () => {
    const outcomes: LocalOutcome[] = [
      { id: 'o1', title: 'Biaya Hidup', type: 'expense', amount: 6_000_000 },
      { id: 'o2', title: 'Dana Darurat', type: 'goal', goalId: 'g1', amount: 5_000_000 },
    ];

    const summary = computeLocalPlanSummary({
      goals,
      incomes,
      outcomes,
      todayIso: '2026-01-01',
    });

    expect(summary.totalIncome).toBe(15_000_000);
    expect(summary.totalExpenseOutcome).toBe(6_000_000);
    expect(summary.totalGoalOutcome).toBe(5_000_000);
    expect(summary.totalOutcome).toBe(11_000_000);
    expect(summary.remainingCashflow).toBe(4_000_000);
    expect(summary.isOverBudget).toBe(false);

    // Percentages against 15M income: 6M = 40%, 5M = 33.3%
    expect(summary.outcomesWithPercent[0]!.percentOfIncome).toBe(40);
    expect(summary.outcomesWithPercent[1]!.percentOfIncome).toBe(33.3);
    expect(summary.expensePercentOfIncome).toBe(40);
    expect(summary.goalPercentOfIncome).toBe(33.3);

    // Only g1 is budgeted in Outcome -> g2 must NOT appear in estimatedGoals
    expect(summary.estimatedGoals).toHaveLength(1);
    expect(summary.unbudgetedGoalCount).toBe(1);
    expect(summary.estimatedGoals[0]!.goal.id).toBe('g1');
    expect(summary.estimatedGoals[0]!.monthsNeeded).toBe(4); // (30M - 10M) / 5M = 4 months
    expect(summary.estimatedGoals[0]!.completedDateIso).toBe('2026-05-01');
  });

  it('aggregates multiple outcome rows targeting the same goal and detects over-budget', () => {
    const outcomes: LocalOutcome[] = [
      { id: 'o1', title: 'Sewa & Makan', type: 'expense', amount: 9_000_000 },
      { id: 'o2', title: 'Dana Nikah (Utama)', type: 'goal', goalId: 'g2', amount: 5_000_000 },
      { id: 'o3', title: 'Dana Nikah (Side)', type: 'goal', goalId: 'g2', amount: 2_500_000 },
    ];

    const summary = computeLocalPlanSummary({
      goals,
      incomes,
      outcomes,
      todayIso: '2026-01-01',
    });

    expect(summary.totalOutcome).toBe(16_500_000);
    expect(summary.remainingCashflow).toBe(-1_500_000);
    expect(summary.isOverBudget).toBe(true);
    expect(summary.estimatedGoals).toHaveLength(1);
    expect(summary.estimatedGoals[0]!.monthlyBudget).toBe(7_500_000);
    expect(summary.estimatedGoals[0]!.percentOfIncome).toBe(50);
    expect(summary.estimatedGoals[0]!.totalYieldEarned).toBeGreaterThan(0);
    expect(summary.estimatedGoals[0]!.monthsNeeded).toBeLessThanOrEqual(14);
  });

  it('omits all goals from estimatedGoals when none are budgeted in outcomes', () => {
    const outcomes: LocalOutcome[] = [
      { id: 'o1', title: 'Living Expenses', type: 'expense', amount: 5_000_000 },
    ];

    const summary = computeLocalPlanSummary({
      goals,
      incomes,
      outcomes,
      todayIso: '2026-01-01',
    });

    expect(summary.estimatedGoals).toHaveLength(0);
    expect(summary.unbudgetedGoalCount).toBe(2);
  });

  it('tracks one_time outcomes (CC/PayLater) separately from recurringRemainingCashflow', () => {
    const outcomes: LocalOutcome[] = [
      { id: 'o1', title: 'Kebutuhan Hidup', type: 'expense', amount: 5_000_000 }, // defaults to 'monthly'
      { id: 'o2', title: 'Tagihan CC', type: 'expense', frequency: 'one_time', amount: 2_500_000 },
      { id: 'o3', title: 'Dana Darurat', type: 'goal', frequency: 'monthly', goalId: 'g1', amount: 4_000_000 },
    ];

    const summary = computeLocalPlanSummary({
      goals,
      incomes,
      outcomes,
      todayIso: '2026-01-01',
    });

    expect(summary.outcomesWithPercent[0]!.frequency).toBe('monthly');
    expect(summary.totalMonthlyOutcome).toBe(9_000_000);
    expect(summary.totalOneTimeOutcome).toBe(2_500_000);
    expect(summary.totalOutcome).toBe(11_500_000);
    expect(summary.remainingCashflow).toBe(3_500_000);
    expect(summary.recurringRemainingCashflow).toBe(6_000_000);
    expect(summary.oneTimeExpensePercentOfIncome).toBe(16.7);
  });

  it('supports one_time goal top-up combined with monthly budget and standalone one_time top-up', () => {
    const combinedOutcomes: LocalOutcome[] = [
      { id: 'o1', title: 'Dana Darurat Rutin', type: 'goal', frequency: 'monthly', goalId: 'g1', amount: 5_000_000 },
      { id: 'o2', title: 'Bonus Dana Darurat', type: 'goal', frequency: 'one_time', goalId: 'g1', amount: 10_000_000 },
      { id: 'o3', title: 'Top-up Nikah 1x', type: 'goal', frequency: 'one_time', goalId: 'g2', amount: 5_000_000 },
    ];

    const summary = computeLocalPlanSummary({
      goals,
      incomes,
      outcomes: combinedOutcomes,
      todayIso: '2026-01-01',
    });

    expect(summary.estimatedGoals).toHaveLength(2);
    const est1 = summary.estimatedGoals.find((e) => e.goal.id === 'g1')!;
    const est2 = summary.estimatedGoals.find((e) => e.goal.id === 'g2')!;

    // g1 needed 20M: 10M one-time + 5M/mo = finishes in 2 months instead of 4!
    expect(est1.monthlyBudget).toBe(5_000_000);
    expect(est1.oneTimeBudget).toBe(10_000_000);
    expect(est1.monthsNeeded).toBe(2);

    // g2 only has a one-time top-up (no monthly budget)
    expect(est2.monthlyBudget).toBe(0);
    expect(est2.oneTimeBudget).toBe(5_000_000);
    expect(est2.unreachableHorizon).toBe(true);
  });

  it('compares multiple plans side-by-side and identifies fastestPlanId and daysFasterThanSlowest', () => {
    const plans: LocalScenarioPlan[] = [
      {
        id: 'plan-slow',
        name: 'Plan A (Santai)',
        incomes: [{ id: 'i1', source: 'Gaji', amount: 12_000_000 }],
        outcomes: [
          { id: 'o1', title: 'Kost', type: 'expense', frequency: 'monthly', amount: 5_000_000 },
          { id: 'o2', title: 'Dana Darurat', type: 'goal', frequency: 'monthly', goalId: 'g1', amount: 2_000_000 },
        ],
      },
      {
        id: 'plan-fast',
        name: 'Plan B (Agresif)',
        incomes: [
          { id: 'i2', source: 'Gaji', amount: 12_000_000 },
          { id: 'i3', source: 'Freelance', amount: 6_000_000 },
        ],
        outcomes: [
          { id: 'o3', title: 'Kost', type: 'expense', frequency: 'monthly', amount: 5_000_000 },
          { id: 'o4', title: 'Dana Darurat', type: 'goal', frequency: 'monthly', goalId: 'g1', amount: 5_000_000 },
          { id: 'o5', title: 'Dana Nikah', type: 'goal', frequency: 'monthly', goalId: 'g2', amount: 3_000_000 },
        ],
      },
    ];

    const result = compareLocalPlans({
      goals,
      plans,
      todayIso: '2026-01-01',
    });

    expect(result.evaluatedPlans).toHaveLength(2);
    expect(result.bestOverallPlanId).toBe('plan-fast');

    const rowG1 = result.goalRows.find((r) => r.goal.id === 'g1')!;
    expect(rowG1.fastestPlanId).toBe('plan-fast');
    const slowCellG1 = rowG1.cells.find((c) => c.planId === 'plan-slow')!;
    const fastCellG1 = rowG1.cells.find((c) => c.planId === 'plan-fast')!;

    expect(slowCellG1.monthsNeeded).toBe(10); // 20M / 2M
    expect(fastCellG1.monthsNeeded).toBe(4); // 20M / 5M
    expect(fastCellG1.isFastest).toBe(true);
    expect(slowCellG1.isFastest).toBe(false);
    expect(fastCellG1.daysFasterThanSlowest).toBeGreaterThan(150);
    expect(slowCellG1.daysFasterThanSlowest).toBeNull();

    // g2 is only budgeted in plan-fast, unbudgeted in plan-slow
    const rowG2 = result.goalRows.find((r) => r.goal.id === 'g2')!;
    expect(rowG2.fastestPlanId).toBe('plan-fast');
    const slowCellG2 = rowG2.cells.find((c) => c.planId === 'plan-slow')!;
    const fastCellG2 = rowG2.cells.find((c) => c.planId === 'plan-fast')!;
    expect(slowCellG2.isBudgeted).toBe(false);
    expect(slowCellG2.countdownLabel).toBe('Tidak di-budget');
    expect(fastCellG2.isBudgeted).toBe(true);
    expect(fastCellG2.daysFasterThanSlowest).toBeNull();
  });

  it('prefers non-over-budget plan as bestOverallPlanId even if an over-budget plan finishes a goal faster', () => {
    const plans: LocalScenarioPlan[] = [
      {
        id: 'plan-healthy',
        name: 'Plan Sehat',
        incomes: [{ id: 'i1', source: 'Gaji', amount: 10_000_000 }],
        outcomes: [
          { id: 'o1', title: 'Hidup', type: 'expense', frequency: 'monthly', amount: 5_000_000 },
          { id: 'o2', title: 'Dana Darurat', type: 'goal', frequency: 'monthly', goalId: 'g1', amount: 4_000_000 },
        ],
      },
      {
        id: 'plan-overbudget',
        name: 'Plan Defisit',
        incomes: [{ id: 'i2', source: 'Gaji', amount: 10_000_000 }],
        outcomes: [
          { id: 'o3', title: 'Hidup', type: 'expense', frequency: 'monthly', amount: 5_000_000 },
          { id: 'o4', title: 'Dana Darurat', type: 'goal', frequency: 'monthly', goalId: 'g1', amount: 8_000_000 },
        ],
      },
    ];

    const result = compareLocalPlans({
      goals: [goals[0]!],
      plans,
      todayIso: '2026-01-01',
    });

    expect(result.goalRows[0]!.fastestPlanId).toBe('plan-overbudget');
    expect(result.bestOverallPlanId).toBe('plan-healthy');
  });
});
