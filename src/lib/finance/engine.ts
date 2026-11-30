import {
  addDaysUtc,
  addMonthsUtc,
  diffDaysUtc,
  formatIsoDate,
  formatShortMonthYear,
  getDaysInMonthUtc,
  toUtcMidnight,
} from './date-utils';
import {
  ContributionHistoryPoint,
  FinanceError,
  RecoveryPlanOption,
  ReverseCalcInput,
  ReverseCalcResult,
  SimGoalInput,
  SimulatedGoalResult,
  SimulationConfig,
  SimulationResult,
  TimelineSnapshot,
  TrajectoryComparisonResult,
  TrajectoryPoint,
  VarianceStatus,
} from './types';

const DEFAULT_MAX_MONTHS = 600; // 50 years cap per PRD

interface InternalGoalState {
  input: SimGoalInput;
  balance: number;
  effectiveTarget: number;
  monthlyRate: number;
  completedDate: Date | null;
  alreadyCompleted: boolean;
  milestoneDates: Map<string, Date>;
  totalContributed: number;
  totalYieldEarned: number;
}

export function simulateRoadmap(
  goalsInput: SimGoalInput[],
  config: SimulationConfig
): SimulationResult {
  const MAX_MONTHS = config.maxMonths ?? DEFAULT_MAX_MONTHS;
  const startDate = toUtcMidnight(config.startDate);
  const startDateIso = formatIsoDate(startDate);
  const monthlyInflation = config.inflationEnabled
    ? Math.pow(1 + config.inflationRateBps / 10_000, 1 / 12) - 1
    : 0;

  const states: InternalGoalState[] = [...goalsInput]
    .sort((a, b) => a.priorityRank - b.priorityRank)
    .map((g) => {
      const alreadyCompleted = g.currentBalance >= g.targetAmount;
      const milestoneDates = new Map<string, Date>();
      for (const ms of g.milestones) {
        if (g.currentBalance >= ms.thresholdAmount) {
          milestoneDates.set(
            ms.id,
            ms.achievedAt ? toUtcMidnight(ms.achievedAt) : startDate
          );
        }
      }

      return {
        input: g,
        balance: g.currentBalance,
        effectiveTarget: g.targetAmount,
        monthlyRate: g.expectedAnnualYieldBps / 10_000 / 12,
        completedDate: alreadyCompleted ? startDate : null,
        alreadyCompleted,
        milestoneDates,
        totalContributed: 0,
        totalYieldEarned: 0,
      };
    });

  const timelineSnapshots: TimelineSnapshot[] = [];

  for (let m = 1; m <= MAX_MONTHS; m++) {
    const activeGoals = states.filter((g) => g.completedDate === null);
    if (activeGoals.length === 0) break;

    const monthStart = addMonthsUtc(startDate, m - 1);
    const daysInMonth = getDaysInMonthUtc(monthStart);
    const startingTotalBalance = states.reduce((sum, g) => sum + g.balance, 0);

    let monthYieldTotal = 0;
    let monthContribTotal = 0;

    // 1. Apply monthly yield & inflation escalation to all incomplete goals
    const prevBalances = new Map<string, number>();
    for (const g of activeGoals) {
      prevBalances.set(g.input.id, g.balance);
      if (monthlyInflation > 0) {
        g.effectiveTarget = Math.round(g.effectiveTarget * (1 + monthlyInflation));
      }
      const yieldEarned = Math.round(g.balance * g.monthlyRate);
      g.balance += yieldEarned;
      g.totalYieldEarned += yieldEarned;
      monthYieldTotal += yieldEarned;
    }

    // 2. Compute total cash pool available this month (monthly capacity + matching lump sums)
    let sharedPool = Math.max(0, Math.round(config.monthlyCapacity));
    for (const ls of config.lumpSums) {
      if (ls.amount <= 0) continue;
      const triggersThisMonth =
        ls.recurrence === 'once'
          ? ls.monthOffset === m
          : m >= ls.monthOffset && (m - ls.monthOffset) % 12 === 0;

      if (!triggersThisMonth) continue;

      if (ls.targetGoalId) {
        const directGoal = activeGoals.find((g) => g.input.id === ls.targetGoalId);
        if (directGoal) {
          const needed = Math.max(0, directGoal.effectiveTarget - directGoal.balance);
          const applied = Math.min(ls.amount, needed);
          directGoal.balance += applied;
          directGoal.totalContributed += applied;
          monthContribTotal += applied;
          sharedPool += ls.amount - applied;
        } else {
          sharedPool += ls.amount;
        }
      } else {
        sharedPool += ls.amount;
      }
    }

    // 3. Allocate sharedPool according to mode (with spillover loop)
    let remainingPool = sharedPool;
    const potentialGain = new Map<string, number>();
    const completionFracOverride = new Map<string, number>();

    for (const g of activeGoals) {
      const startBal = prevBalances.get(g.input.id) ?? g.balance;
      potentialGain.set(g.input.id, g.balance - startBal); // Yield + direct lump sums so far
    }

    if (config.mode === 'waterfall') {
      let cumulativeConsumed = 0;
      for (const g of activeGoals) {
        if (remainingPool <= 0) break;
        const needed = Math.max(0, g.effectiveTarget - g.balance);
        if (needed === 0) continue;

        const contribution = Math.min(remainingPool, needed);
        g.balance += contribution;
        g.totalContributed += contribution;
        monthContribTotal += contribution;
        remainingPool -= contribution;
        cumulativeConsumed += contribution;
        potentialGain.set(g.input.id, (potentialGain.get(g.input.id) ?? 0) + sharedPool);

        if (g.balance >= g.effectiveTarget && sharedPool > 0) {
          completionFracOverride.set(
            g.input.id,
            Math.min(1, Math.max(0, cumulativeConsumed / sharedPool))
          );
        }
      }
    } else {
      let safety = 0;
      while (remainingPool >= 1 && safety < 25) {
        safety++;
        const unfunded = activeGoals.filter((g) => g.balance < g.effectiveTarget);
        if (unfunded.length === 0) break;

        if (config.overflowStrategy === 'highest_priority' && safety > 1) {
          const top = unfunded[0]!;
          const needed = Math.max(0, top.effectiveTarget - top.balance);
          const applied = Math.min(remainingPool, needed);
          top.balance += applied;
          top.totalContributed += applied;
          monthContribTotal += applied;
          potentialGain.set(top.input.id, (potentialGain.get(top.input.id) ?? 0) + remainingPool);
          remainingPool -= applied;
        } else {
          const totalWeight = unfunded.reduce(
            (acc, g) => acc + Math.max(0, g.input.weightBps ?? 0),
            0
          );
          let spentThisPass = 0;

          for (const g of unfunded) {
            const share =
              totalWeight > 0
                ? Math.floor(remainingPool * (Math.max(0, g.input.weightBps ?? 0) / totalWeight))
                : Math.floor(remainingPool / unfunded.length);
            const needed = Math.max(0, g.effectiveTarget - g.balance);
            const applied = Math.min(share, needed);
            g.balance += applied;
            g.totalContributed += applied;
            monthContribTotal += applied;
            potentialGain.set(g.input.id, (potentialGain.get(g.input.id) ?? 0) + share);
            spentThisPass += applied;
          }

          if (spentThisPass === 0) {
            const top = unfunded[0]!;
            const needed = Math.max(0, top.effectiveTarget - top.balance);
            const applied = Math.min(remainingPool, needed);
            top.balance += applied;
            top.totalContributed += applied;
            monthContribTotal += applied;
            potentialGain.set(top.input.id, (potentialGain.get(top.input.id) ?? 0) + remainingPool);
            remainingPool -= applied;
            if (applied === 0) break;
          } else {
            remainingPool -= spentThisPass;
          }
        }
      }
    }

    // 4. Interpolate exact dates for crossed sub-milestones & goal completion
    for (const g of activeGoals) {
      const startBal = prevBalances.get(g.input.id) ?? g.balance;
      const actualDelta = g.balance - startBal;
      const rateDelta = Math.max(actualDelta, potentialGain.get(g.input.id) ?? actualDelta);

      for (const ms of g.input.milestones) {
        if (!g.milestoneDates.has(ms.id) && g.balance >= ms.thresholdAmount) {
          const frac =
            rateDelta > 0
              ? Math.min(1, Math.max(0, (ms.thresholdAmount - startBal) / rateDelta))
              : 1;
          g.milestoneDates.set(
            ms.id,
            addDaysUtc(monthStart, Math.round(frac * daysInMonth))
          );
        }
      }

      if (g.balance >= g.effectiveTarget) {
        const frac =
          completionFracOverride.get(g.input.id) ??
          (rateDelta > 0
            ? Math.min(1, Math.max(0, (g.effectiveTarget - startBal) / rateDelta))
            : 1);
        g.completedDate = addDaysUtc(monthStart, Math.round(frac * daysInMonth));
      }
    }

    // 5. Record monthly snapshot for charting
    timelineSnapshots.push({
      monthOffset: m,
      dateIso: formatIsoDate(addMonthsUtc(startDate, m)),
      startingTotalBalance,
      totalBalance: states.reduce((sum, g) => sum + g.balance, 0),
      monthContributions: monthContribTotal,
      monthYield: monthYieldTotal,
      goalBalances: Object.fromEntries(states.map((g) => [g.input.id, g.balance])),
    });
  }

  let anyUnreachable = false;
  let latestCompletion: Date | null = null;

  const goals: SimulatedGoalResult[] = states.map((s) => {
    const unreachable = s.completedDate === null;
    if (unreachable) {
      anyUnreachable = true;
    } else if (
      s.completedDate &&
      (!latestCompletion || s.completedDate.getTime() > latestCompletion.getTime())
    ) {
      latestCompletion = s.completedDate;
    }

    const progressPct =
      s.input.targetAmount > 0
        ? Math.min(100, Math.round((s.input.currentBalance / s.input.targetAmount) * 1000) / 10)
        : 100;

    return {
      id: s.input.id,
      title: s.input.title,
      category: s.input.category,
      priorityRank: s.input.priorityRank,
      targetAmount: s.input.targetAmount,
      effectiveTarget: s.effectiveTarget,
      currentBalance: s.input.currentBalance,
      expectedAnnualYieldBps: s.input.expectedAnnualYieldBps,
      weightBps: s.input.weightBps ?? 0,
      completedDateIso: s.completedDate ? formatIsoDate(s.completedDate) : null,
      alreadyCompleted: s.alreadyCompleted,
      unreachableHorizon: unreachable,
      totalContributed: s.totalContributed,
      totalYieldEarned: s.totalYieldEarned,
      progressPct,
      milestones: s.input.milestones.map((ms) => {
        const proj = s.milestoneDates.get(ms.id);
        const achieved = s.input.currentBalance >= ms.thresholdAmount;
        return {
          id: ms.id,
          label: ms.label,
          thresholdAmount: ms.thresholdAmount,
          projectedDateIso: proj ? formatIsoDate(proj) : null,
          achieved,
          achievedAtIso: ms.achievedAt ?? (achieved && proj ? formatIsoDate(proj) : null),
        };
      }),
    };
  });

  const overallCompletionDateIso =
    states.length === 0 || anyUnreachable || !latestCompletion
      ? null
      : formatIsoDate(latestCompletion);

  return {
    startDateIso,
    overallCompletionDateIso,
    unreachableHorizon: anyUnreachable,
    totalMonthsSimulated: timelineSnapshots.length,
    totalYieldEarned: states.reduce((sum, s) => sum + s.totalYieldEarned, 0),
    totalContributed: states.reduce((sum, s) => sum + s.totalContributed, 0),
    goals,
    timelineSnapshots,
  };
}

export function calculateRequiredMonthlySavings(params: ReverseCalcInput): ReverseCalcResult {
  const {
    targetAmount,
    currentBalance,
    monthsRemaining,
    expectedAnnualYieldBps,
    inflationRateBps = 0,
  } = params;

  if (targetAmount <= 0 || currentBalance < 0) {
    throw new FinanceError('INVALID_INPUT', 'Target amount must be positive and balance non-negative');
  }

  if (currentBalance >= targetAmount) {
    return {
      requiredMonthly: 0,
      requiredWeekly: 0,
      requiredDaily: 0,
      adjustedTarget: targetAmount,
    };
  }

  if (monthsRemaining <= 0) {
    throw new FinanceError(
      'TARGET_DATE_IN_PAST',
      'Desired target date must be in the future when current balance is below target.'
    );
  }

  const iMonth =
    inflationRateBps > 0 ? Math.pow(1 + inflationRateBps / 10_000, 1 / 12) - 1 : 0;
  const adjustedTarget = Math.round(targetAmount * Math.pow(1 + iMonth, monthsRemaining));

  const r = expectedAnnualYieldBps / 10_000 / 12;
  let requiredMonthly: number;

  if (r === 0) {
    requiredMonthly = (adjustedTarget - currentBalance) / monthsRemaining;
  } else {
    const growthFactor = Math.pow(1 + r, monthsRemaining);
    const futurePrincipal = currentBalance * growthFactor;
    if (futurePrincipal >= adjustedTarget) {
      requiredMonthly = 0;
    } else {
      requiredMonthly = (adjustedTarget - futurePrincipal) / ((growthFactor - 1) / r);
    }
  }

  const monthlyRounded = Math.ceil(requiredMonthly / 1000) * 1000;
  return {
    requiredMonthly: monthlyRounded,
    requiredWeekly: Math.ceil(monthlyRounded / 4.333),
    requiredDaily: Math.ceil(monthlyRounded / 30.4375),
    adjustedTarget,
  };
}

export function calculateRecoveryPlan(params: {
  targetAmount: number;
  currentBalance: number;
  baselineCompletionDateIso: string | null;
  todayIso: string;
  currentMonthlyCapacity: number;
  expectedAnnualYieldBps: number;
  inflationRateBps?: number;
}): RecoveryPlanOption[] {
  const {
    targetAmount,
    currentBalance,
    baselineCompletionDateIso,
    todayIso,
    currentMonthlyCapacity,
    expectedAnnualYieldBps,
    inflationRateBps = 0,
  } = params;

  if (!baselineCompletionDateIso || currentBalance >= targetAmount) {
    return [];
  }

  const remainingDays = diffDaysUtc(baselineCompletionDateIso, todayIso);
  if (remainingDays <= 30) return [];

  const totalMonthsLeft = remainingDays / 30.4375;
  const r = expectedAnnualYieldBps / 10_000 / 12;
  const iMonth = inflationRateBps > 0 ? Math.pow(1 + inflationRateBps / 10_000, 1 / 12) - 1 : 0;
  const adjustedTarget = Math.round(targetAmount * Math.pow(1 + iMonth, totalMonthsLeft));

  // How much balance is expected right now vs shortfall to maintain baseline?
  // Compute shortfall at target date if we only save `currentMonthlyCapacity` for remaining months:
  const durations = [3, 6].filter((d) => d < totalMonthsLeft);

  return durations.map((k) => {
    // Future value at baseline target date if we save `X` for `k` months, then `currentMonthlyCapacity` for `totalMonthsLeft - k` months.
    const restMonths = Math.max(0, totalMonthsLeft - k);
    let extraMonthlyNeeded = 0;

    if (r === 0) {
      const projectedWithoutCatchup =
        currentBalance + currentMonthlyCapacity * totalMonthsLeft;
      const gap = Math.max(0, adjustedTarget - projectedWithoutCatchup);
      extraMonthlyNeeded = Math.ceil(gap / k / 1000) * 1000;
    } else {
      const fvPrincipal = currentBalance * Math.pow(1 + r, totalMonthsLeft);
      const fvRest =
        currentMonthlyCapacity * ((Math.pow(1 + r, restMonths) - 1) / r);
      const fvFirstKBaseline =
        currentMonthlyCapacity *
        ((Math.pow(1 + r, k) - 1) / r) *
        Math.pow(1 + r, restMonths);
      const gapAtTarget = Math.max(
        0,
        adjustedTarget - (fvPrincipal + fvFirstKBaseline + fvRest)
      );
      const factor = ((Math.pow(1 + r, k) - 1) / r) * Math.pow(1 + r, restMonths);
      extraMonthlyNeeded =
        factor > 0 ? Math.ceil(gapAtTarget / factor / 1000) * 1000 : 0;
    }

    return {
      durationMonths: k,
      temporaryMonthlyCapacity: currentMonthlyCapacity + extraMonthlyNeeded,
      extraMonthlyNeeded,
      feasible: extraMonthlyNeeded > 0,
    };
  });
}

export function computeTrajectoryComparison(params: {
  goals: SimGoalInput[];
  config: Omit<SimulationConfig, 'startDate'>;
  planStartDateIso: string;
  todayIso: string;
  contributions: ContributionHistoryPoint[];
}): TrajectoryComparisonResult {
  const { goals, config, planStartDateIso, todayIso, contributions } = params;

  const planStart = toUtcMidnight(planStartDateIso);
  const today = toUtcMidnight(todayIso);

  const hasExactInitialBalances =
    goals.length > 0 && goals.every((g) => typeof g.initialBalance === 'number');

  // Reconstruct starting balances at planStart using exact per-goal initialBalance when available,
  // falling back to proportional reconstruction from contribution history.
  const signedNetByAll = contributions.reduce((acc, c) => {
    const sign = c.entryType === 'withdrawal' ? -1 : 1;
    return acc + sign * c.amount;
  }, 0);

  const currentTotalBalance = goals.reduce((sum, g) => sum + g.currentBalance, 0);
  const initialTotalBalance = hasExactInitialBalances
    ? goals.reduce((sum, g) => sum + Math.max(0, g.initialBalance ?? 0), 0)
    : Math.max(0, currentTotalBalance - signedNetByAll);

  const totalInitialScale = currentTotalBalance > 0 ? initialTotalBalance / currentTotalBalance : 0;
  const baselineGoals: SimGoalInput[] = goals.map((g) => ({
    ...g,
    currentBalance: hasExactInitialBalances
      ? Math.max(0, g.initialBalance ?? 0)
      : Math.round(g.currentBalance * totalInitialScale),
    milestones: [],
  }));

  const baselineSim = simulateRoadmap(baselineGoals, {
    ...config,
    startDate: planStart,
    maxMonths: 240,
  });

  const forecastSim = simulateRoadmap(goals, {
    ...config,
    startDate: today,
    maxMonths: 240,
  });

  // Build month-keyed map from planStart through end of forecast/baseline (capped for clean chart)
  const monthMap = new Map<string, TrajectoryPoint>();

  const ensurePoint = (monthIso: string): TrajectoryPoint => {
    const existing = monthMap.get(monthIso);
    if (existing) return existing;
    const pt: TrajectoryPoint = {
      monthIso,
      label: formatShortMonthYear(monthIso),
      baselineBalance: null,
      actualBalance: null,
      forecastBalance: null,
      monthContributions: 0,
      monthYield: 0,
    };
    monthMap.set(monthIso, pt);
    return pt;
  };

  // Anchor planStart month
  const startMonthIso = `${planStart.getUTCFullYear()}-${String(planStart.getUTCMonth() + 1).padStart(2, '0')}-01`;
  const startPoint = ensurePoint(startMonthIso);
  startPoint.baselineBalance = initialTotalBalance;
  startPoint.actualBalance = initialTotalBalance;

  for (const snap of baselineSim.timelineSnapshots) {
    const mIso = `${snap.dateIso.slice(0, 7)}-01`;
    const pt = ensurePoint(mIso);
    pt.baselineBalance = snap.totalBalance;
  }

  // Build actual monthly series from planStart to today's month
  const sortedContribs = [...contributions].sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  const todayMonthIso = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, '0')}-01`;

  let runningActual = initialTotalBalance;
  let cursor = parseMonthStart(startMonthIso);
  const todayMonthDate = parseMonthStart(todayMonthIso);

  while (cursor.getTime() <= todayMonthDate.getTime()) {
    const ym = formatIsoDate(cursor).slice(0, 7);
    const mIso = `${ym}-01`;
    let monthContrib = 0;
    let monthYield = 0;

    for (const c of sortedContribs) {
      if (c.dateIso.slice(0, 7) === ym) {
        if (c.entryType === 'deposit') {
          runningActual += c.amount;
          monthContrib += c.amount;
        } else if (c.entryType === 'withdrawal') {
          runningActual = Math.max(0, runningActual - c.amount);
          monthContrib -= c.amount;
        } else {
          runningActual += c.amount;
          monthYield += c.amount;
        }
      }
    }

    const pt = ensurePoint(mIso);
    pt.actualBalance = runningActual;
    pt.monthContributions = monthContrib;
    pt.monthYield = monthYield;
    if (mIso === todayMonthIso) {
      pt.forecastBalance = currentTotalBalance;
    }

    cursor = addMonthsUtc(cursor, 1);
  }

  const todayAnchorPt = ensurePoint(todayMonthIso);
  todayAnchorPt.forecastBalance = currentTotalBalance;

  for (const snap of forecastSim.timelineSnapshots) {
    const mIso = `${snap.dateIso.slice(0, 7)}-01`;
    const pt = ensurePoint(mIso);
    pt.forecastBalance = snap.totalBalance;
    if (pt.monthContributions === 0) pt.monthContributions = snap.monthContributions;
    if (pt.monthYield === 0) pt.monthYield = snap.monthYield;
  }

  const points = Array.from(monthMap.values())
    .sort((a, b) => a.monthIso.localeCompare(b.monthIso))
    .slice(0, 72);

  // Variance between baseline completion date and current forecast completion date
  const baselineDateIso = baselineSim.overallCompletionDateIso;
  const forecastDateIso = forecastSim.overallCompletionDateIso;
  let variance: VarianceStatus;

  if (!forecastDateIso && config.monthlyCapacity <= 0) {
    variance = {
      kind: 'paused',
      daysDelta: 0,
      label: 'Paused — Set monthly savings to forecast',
      baselineDateIso,
      forecastDateIso,
    };
  } else if (baselineDateIso && forecastDateIso) {
    const daysDelta = diffDaysUtc(baselineDateIso, forecastDateIso);
    if (Math.abs(daysDelta) <= 5) {
      variance = {
        kind: 'on_track',
        daysDelta: 0,
        label: 'On Track with Baseline Plan',
        baselineDateIso,
        forecastDateIso,
      };
    } else if (daysDelta > 5) {
      variance = {
        kind: 'ahead',
        daysDelta,
        label: `Ahead by ${formatVarianceSpan(daysDelta)}`,
        baselineDateIso,
        forecastDateIso,
      };
    } else {
      const behindDays = Math.abs(daysDelta);
      variance = {
        kind: 'behind',
        daysDelta,
        label: `Behind by ${formatVarianceSpan(behindDays)}`,
        baselineDateIso,
        forecastDateIso,
      };
    }
  } else {
    variance = {
      kind: 'on_track',
      daysDelta: 0,
      label: 'Active Roadmap',
      baselineDateIso,
      forecastDateIso,
    };
  }

  const firstActiveGoal = forecastSim.goals.find((g) => !g.alreadyCompleted);
  const recoveryOptions =
    variance.kind === 'behind' && firstActiveGoal
      ? calculateRecoveryPlan({
          targetAmount: firstActiveGoal.targetAmount,
          currentBalance: firstActiveGoal.currentBalance,
          baselineCompletionDateIso: baselineSim.goals.find(
            (g) => g.id === firstActiveGoal.id
          )?.completedDateIso ?? baselineDateIso,
          todayIso,
          currentMonthlyCapacity: config.monthlyCapacity,
          expectedAnnualYieldBps: firstActiveGoal.expectedAnnualYieldBps,
          inflationRateBps: config.inflationEnabled ? config.inflationRateBps : 0,
        })
      : [];

  return { points, variance, recoveryOptions };
}

function parseMonthStart(monthIso: string): Date {
  return toUtcMidnight(`${monthIso.slice(0, 7)}-01`);
}

function formatVarianceSpan(absDays: number): string {
  const months = Math.floor(absDays / 30.4375);
  const days = Math.round(absDays - months * 30.4375);
  const parts: string[] = [];
  if (months > 0) parts.push(`${months} mo${months > 1 ? 's' : ''}`);
  if (days > 0) parts.push(`${days} day${days > 1 ? 's' : ''}`);
  return parts.join(' ') || `${absDays} days`;
}
