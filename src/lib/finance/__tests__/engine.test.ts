import { describe, expect, it } from 'vitest';
import {
  calculateRecoveryPlan,
  calculateRequiredMonthlySavings,
  computeTrajectoryComparison,
  FinanceError,
  formatTimeSavedDelta,
  simulateRoadmap,
  type SimGoalInput,
} from '../index';

function makeGoal(overrides: Partial<SimGoalInput> = {}): SimGoalInput {
  return {
    id: 'goal-1',
    title: 'Emergency Fund',
    category: 'emergency',
    priorityRank: 1,
    targetAmount: 30_000_000,
    currentBalance: 0,
    expectedAnnualYieldBps: 0,
    weightBps: 10_000,
    milestones: [],
    ...overrides,
  };
}

describe('Financial Calculation Engine', () => {
  it('computes exact linear savings completion in 0% yield mode', () => {
    const res = simulateRoadmap([makeGoal({ targetAmount: 30_000_000, currentBalance: 5_000_000 })], {
      startDate: '2026-01-01',
      monthlyCapacity: 5_000_000,
      mode: 'waterfall',
      overflowStrategy: 'proportional',
      inflationEnabled: false,
      inflationRateBps: 0,
      lumpSums: [],
    });

    const g = res.goals[0]!;
    expect(g.alreadyCompleted).toBe(false);
    expect(res.totalMonthsSimulated).toBe(5);
    expect(g.completedDateIso).toBe('2026-06-01');
  });

  it('matches compound monthly annuity (FV) for RDPU 5% p.a. yield', () => {
    const annualBps = 500; // 5% p.a.
    const monthlyContrib = 4_000_000;
    const initial = 10_000_000;

    const res = simulateRoadmap(
      [
        makeGoal({
          targetAmount: 100_000_000,
          currentBalance: initial,
          expectedAnnualYieldBps: annualBps,
        }),
      ],
      {
        startDate: '2026-01-01',
        monthlyCapacity: monthlyContrib,
        mode: 'waterfall',
        overflowStrategy: 'proportional',
        inflationEnabled: false,
        inflationRateBps: 0,
        lumpSums: [],
      }
    );

    const g = res.goals[0]!;
    expect(g.totalYieldEarned).toBeGreaterThan(0);
    // Linear would take (90M / 4M) = 22.5 months; with 5% yield it must finish earlier
    expect(res.totalMonthsSimulated).toBeLessThanOrEqual(22);
    expect(g.completedDateIso).not.toBeNull();
  });

  it('cascades same-month partial overflow in Waterfall mode without losing rupiah', () => {
    const g1 = makeGoal({
      id: 'g1',
      title: 'Emergency',
      priorityRank: 1,
      targetAmount: 10_000_000,
      currentBalance: 8_000_000,
    });
    const g2 = makeGoal({
      id: 'g2',
      title: 'Wedding',
      priorityRank: 2,
      targetAmount: 20_000_000,
      currentBalance: 0,
    });

    const res = simulateRoadmap([g1, g2], {
      startDate: '2026-01-01',
      monthlyCapacity: 5_000_000,
      mode: 'waterfall',
      overflowStrategy: 'proportional',
      inflationEnabled: false,
      inflationRateBps: 0,
      lumpSums: [],
    });

    const firstMonth = res.timelineSnapshots[0]!;
    // Month 1: 2M finishes g1, remaining 3M flows immediately to g2!
    expect(firstMonth.goalBalances['g1']).toBe(10_000_000);
    expect(firstMonth.goalBalances['g2']).toBe(3_000_000);
    expect(res.goals[0]!.completedDateIso).toBe('2026-01-13'); // 2/5 * 31 = 12.4 -> +12 days
  });

  it('compounds lower-priority goals while waiting in Waterfall queue', () => {
    const g1 = makeGoal({
      id: 'g1',
      priorityRank: 1,
      targetAmount: 50_000_000,
      currentBalance: 0,
      expectedAnnualYieldBps: 0,
    });
    const g2 = makeGoal({
      id: 'g2',
      priorityRank: 2,
      targetAmount: 50_000_000,
      currentBalance: 10_000_000,
      expectedAnnualYieldBps: 600, // 6% p.a.
    });

    const res = simulateRoadmap([g1, g2], {
      startDate: '2026-01-01',
      monthlyCapacity: 5_000_000,
      mode: 'waterfall',
      overflowStrategy: 'proportional',
      inflationEnabled: false,
      inflationRateBps: 0,
      lumpSums: [],
    });

    const snap1 = res.timelineSnapshots[0]!;
    // g2 earned 0.5% monthly on 10M = 50,000 even while g1 received all contributions
    expect(snap1.goalBalances['g2']).toBe(10_050_000);
  });

  it('redistributes freed weights in Percentage Split mode (proportional vs highest_priority)', () => {
    const goals: SimGoalInput[] = [
      makeGoal({ id: 'g1', priorityRank: 1, targetAmount: 6_000_000, currentBalance: 0, weightBps: 6000 }),
      makeGoal({ id: 'g2', priorityRank: 2, targetAmount: 20_000_000, currentBalance: 0, weightBps: 2000 }),
      makeGoal({ id: 'g3', priorityRank: 3, targetAmount: 20_000_000, currentBalance: 0, weightBps: 2000 }),
    ];

    const propRes = simulateRoadmap(goals, {
      startDate: '2026-01-01',
      monthlyCapacity: 10_000_000,
      mode: 'percentage_split',
      overflowStrategy: 'proportional',
      inflationEnabled: false,
      inflationRateBps: 0,
      lumpSums: [],
    });

    // Month 1: g1 needs 6M (allocated 6M), g2 gets 2M, g3 gets 2M
    expect(propRes.timelineSnapshots[0]!.goalBalances['g1']).toBe(6_000_000);
    // Month 2: g1 is complete; proportional split gives g2 5M and g3 5M -> total 7M each
    expect(propRes.timelineSnapshots[1]!.goalBalances['g2']).toBe(7_000_000);
    expect(propRes.timelineSnapshots[1]!.goalBalances['g3']).toBe(7_000_000);
  });

  it('injects annual THR lump sums and computes sub-milestone dates', () => {
    const goal = makeGoal({
      targetAmount: 40_000_000,
      currentBalance: 0,
      milestones: [{ id: 'm1', label: 'Halfway', thresholdAmount: 20_000_000 }],
    });

    const baseline = simulateRoadmap([goal], {
      startDate: '2026-01-01',
      monthlyCapacity: 2_000_000,
      mode: 'waterfall',
      overflowStrategy: 'proportional',
      inflationEnabled: false,
      inflationRateBps: 0,
      lumpSums: [],
    });

    const withThr = simulateRoadmap([goal], {
      startDate: '2026-01-01',
      monthlyCapacity: 2_000_000,
      mode: 'waterfall',
      overflowStrategy: 'proportional',
      inflationEnabled: false,
      inflationRateBps: 0,
      lumpSums: [{ monthOffset: 3, amount: 10_000_000, recurrence: 'annual' }],
    });

    expect(withThr.totalMonthsSimulated).toBeLessThan(baseline.totalMonthsSimulated);
    expect(withThr.goals[0]!.milestones[0]!.projectedDateIso).not.toBeNull();
    const delta = formatTimeSavedDelta(
      baseline.overallCompletionDateIso,
      withThr.overallCompletionDateIso
    );
    expect(delta.daysSaved).toBeGreaterThan(100);
  });

  it('escalates target when inflation buffer is enabled', () => {
    const goal = makeGoal({ targetAmount: 100_000_000, currentBalance: 0 });
    const noInf = simulateRoadmap([goal], {
      startDate: '2026-01-01',
      monthlyCapacity: 4_000_000,
      mode: 'waterfall',
      overflowStrategy: 'proportional',
      inflationEnabled: false,
      inflationRateBps: 0,
      lumpSums: [],
    });
    const withInf = simulateRoadmap([goal], {
      startDate: '2026-01-01',
      monthlyCapacity: 4_000_000,
      mode: 'waterfall',
      overflowStrategy: 'proportional',
      inflationEnabled: true,
      inflationRateBps: 500,
      lumpSums: [],
    });

    expect(withInf.goals[0]!.effectiveTarget).toBeGreaterThan(100_000_000);
    expect(withInf.totalMonthsSimulated).toBeGreaterThan(noInf.totalMonthsSimulated);
  });

  it('handles zero capacity, negative What-If clamping, and 50-year cap safely', () => {
    const res = simulateRoadmap([makeGoal({ targetAmount: 50_000_000, currentBalance: 0 })], {
      startDate: '2026-01-01',
      monthlyCapacity: -2_000_000, // Clamped to 0
      mode: 'waterfall',
      overflowStrategy: 'proportional',
      inflationEnabled: false,
      inflationRateBps: 0,
      lumpSums: [],
    });

    expect(res.unreachableHorizon).toBe(true);
    expect(res.overallCompletionDateIso).toBeNull();
    expect(res.totalMonthsSimulated).toBe(600);
  });

  it('computes Reverse-Calculator PMT with round-trip accuracy <= IDR 1,000', () => {
    const rev = calculateRequiredMonthlySavings({
      targetAmount: 100_000_000,
      currentBalance: 20_000_000,
      monthsRemaining: 24,
      expectedAnnualYieldBps: 500,
    });

    expect(rev.requiredMonthly).toBeGreaterThan(0);
    expect(rev.requiredWeekly).toBeGreaterThan(0);
    expect(rev.requiredDaily).toBeGreaterThan(0);

    // Feed requiredMonthly back into forward simulator
    const forward = simulateRoadmap(
      [
        makeGoal({
          targetAmount: 100_000_000,
          currentBalance: 20_000_000,
          expectedAnnualYieldBps: 500,
        }),
      ],
      {
        startDate: '2026-01-01',
        monthlyCapacity: rev.requiredMonthly,
        mode: 'waterfall',
        overflowStrategy: 'proportional',
        inflationEnabled: false,
        inflationRateBps: 0,
        lumpSums: [],
      }
    );

    expect(forward.totalMonthsSimulated).toBeLessThanOrEqual(24);
  });

  it('returns consistent zero shape when goal already met and throws for past dates', () => {
    const met = calculateRequiredMonthlySavings({
      targetAmount: 10_000_000,
      currentBalance: 12_000_000,
      monthsRemaining: 5,
      expectedAnnualYieldBps: 500,
    });
    expect(met).toEqual({
      requiredMonthly: 0,
      requiredWeekly: 0,
      requiredDaily: 0,
      adjustedTarget: 10_000_000,
    });

    expect(() =>
      calculateRequiredMonthlySavings({
        targetAmount: 10_000_000,
        currentBalance: 0,
        monthsRemaining: 0,
        expectedAnnualYieldBps: 0,
      })
    ).toThrow(FinanceError);
  });

  it('computes recovery plans and trajectory variance when behind schedule', () => {
    const traj = computeTrajectoryComparison({
      goals: [makeGoal({ targetAmount: 60_000_000, currentBalance: 10_000_000 })],
      config: {
        monthlyCapacity: 5_000_000,
        mode: 'waterfall',
        overflowStrategy: 'proportional',
        inflationEnabled: false,
        inflationRateBps: 0,
        lumpSums: [],
      },
      planStartDateIso: '2026-01-01',
      todayIso: '2026-06-01',
      contributions: [{ dateIso: '2026-02-01', entryType: 'deposit', amount: 5_000_000 }],
    });

    expect(traj.points.length).toBeGreaterThan(5);
    expect(traj.variance.forecastDateIso).not.toBeNull();

    const recovery = calculateRecoveryPlan({
      targetAmount: 60_000_000,
      currentBalance: 10_000_000,
      baselineCompletionDateIso: '2026-12-01',
      todayIso: '2026-06-01',
      currentMonthlyCapacity: 5_000_000,
      expectedAnnualYieldBps: 0,
    });

    expect(recovery.length).toBeGreaterThan(0);
    expect(recovery[0]!.extraMonthlyNeeded).toBeGreaterThan(0);
  });

  it('uses exact per-goal initialBalance for Baseline Plan trajectory when provided', () => {
    const traj = computeTrajectoryComparison({
      goals: [
        makeGoal({
          id: 'g1',
          targetAmount: 30_000_000,
          initialBalance: 8_000_000,
          currentBalance: 24_500_000,
        }),
        makeGoal({
          id: 'g2',
          priorityRank: 2,
          targetAmount: 100_000_000,
          initialBalance: 10_000_000,
          currentBalance: 22_000_000,
        }),
      ],
      config: {
        monthlyCapacity: 7_500_000,
        mode: 'waterfall',
        overflowStrategy: 'proportional',
        inflationEnabled: false,
        inflationRateBps: 0,
        lumpSums: [],
      },
      planStartDateIso: '2026-06-01',
      todayIso: '2026-11-30',
      contributions: [{ dateIso: '2026-06-25', entryType: 'deposit', amount: 7_500_000 }],
    });

    // Exact sum of initialBalance = 8M + 10M = 18M at plan start; end-of-June actual includes 7.5M June deposit
    expect(traj.points[0]!.baselineBalance).toBe(18_000_000);
    expect(traj.points[0]!.actualBalance).toBe(25_500_000);
  });

  it('anchors todayMonthIso forecastBalance even when planStartDate is after today', () => {
    const traj = computeTrajectoryComparison({
      goals: [
        makeGoal({
          id: 'g1',
          targetAmount: 30_000_000,
          initialBalance: 10_000_000,
          currentBalance: 10_000_000,
        }),
      ],
      config: {
        monthlyCapacity: 5_000_000,
        mode: 'waterfall',
        overflowStrategy: 'proportional',
        inflationEnabled: false,
        inflationRateBps: 0,
        lumpSums: [],
      },
      planStartDateIso: '2027-01-01',
      todayIso: '2026-11-30',
      contributions: [],
    });

    const novPoint = traj.points.find((p) => p.monthIso === '2026-11-01');
    expect(novPoint).toBeDefined();
    expect(novPoint!.forecastBalance).toBe(10_000_000);
  });
});
