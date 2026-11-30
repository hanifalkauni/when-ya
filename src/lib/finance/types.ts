export type AllocationMode = 'waterfall' | 'percentage_split';
export type OverflowStrategy = 'proportional' | 'highest_priority';
export type GoalCategory =
  | 'emergency'
  | 'wedding'
  | 'housing'
  | 'education'
  | 'travel'
  | 'custom';

export type FinanceErrorCode = 'TARGET_DATE_IN_PAST' | 'INVALID_INPUT';

export class FinanceError extends Error {
  public readonly code: FinanceErrorCode;

  constructor(code: FinanceErrorCode, message: string) {
    super(message);
    this.name = 'FinanceError';
    this.code = code;
  }
}

export interface SimMilestoneInput {
  id: string;
  label: string;
  thresholdAmount: number;
  achievedAt?: string | null;
}

export interface SimGoalInput {
  id: string;
  title: string;
  category: GoalCategory;
  priorityRank: number;
  targetAmount: number;
  initialBalance?: number;
  currentBalance: number;
  expectedAnnualYieldBps: number;
  weightBps?: number;
  targetDateOverride?: string | null;
  milestones: SimMilestoneInput[];
}

export interface LumpSumEvent {
  id?: string;
  label?: string;
  monthOffset: number;
  amount: number;
  recurrence: 'once' | 'annual';
  targetGoalId?: string;
}

export interface SimulationConfig {
  startDate: Date | string;
  monthlyCapacity: number;
  mode: AllocationMode;
  overflowStrategy: OverflowStrategy;
  inflationEnabled: boolean;
  inflationRateBps: number;
  lumpSums: LumpSumEvent[];
  maxMonths?: number;
}

export interface SimulatedMilestoneResult {
  id: string;
  label: string;
  thresholdAmount: number;
  projectedDateIso: string | null;
  achieved: boolean;
  achievedAtIso: string | null;
}

export interface SimulatedGoalResult {
  id: string;
  title: string;
  category: GoalCategory;
  priorityRank: number;
  targetAmount: number;
  effectiveTarget: number;
  currentBalance: number;
  expectedAnnualYieldBps: number;
  weightBps: number;
  completedDateIso: string | null;
  alreadyCompleted: boolean;
  unreachableHorizon: boolean;
  totalContributed: number;
  totalYieldEarned: number;
  progressPct: number;
  milestones: SimulatedMilestoneResult[];
}

export interface TimelineSnapshot {
  monthOffset: number;
  dateIso: string;
  startingTotalBalance: number;
  totalBalance: number;
  monthContributions: number;
  monthYield: number;
  goalBalances: Record<string, number>;
}

export interface SimulationResult {
  startDateIso: string;
  overallCompletionDateIso: string | null;
  unreachableHorizon: boolean;
  totalMonthsSimulated: number;
  totalYieldEarned: number;
  totalContributed: number;
  goals: SimulatedGoalResult[];
  timelineSnapshots: TimelineSnapshot[];
}

export interface ReverseCalcInput {
  targetAmount: number;
  initialBalance?: number;
  currentBalance: number;
  monthsRemaining: number;
  expectedAnnualYieldBps: number;
  inflationRateBps?: number;
}

export interface ReverseCalcResult {
  requiredMonthly: number;
  requiredWeekly: number;
  requiredDaily: number;
  adjustedTarget: number;
}

export interface RecoveryPlanOption {
  durationMonths: number;
  temporaryMonthlyCapacity: number;
  extraMonthlyNeeded: number;
  feasible: boolean;
}

export interface VarianceStatus {
  kind: 'on_track' | 'ahead' | 'behind' | 'paused';
  daysDelta: number;
  label: string;
  baselineDateIso: string | null;
  forecastDateIso: string | null;
}

export interface TrajectoryPoint {
  monthIso: string;
  label: string;
  baselineBalance: number | null;
  actualBalance: number | null;
  forecastBalance: number | null;
  monthContributions: number;
  monthYield: number;
}

export interface ContributionHistoryPoint {
  dateIso: string;
  entryType: 'deposit' | 'withdrawal' | 'yield_adjustment';
  amount: number;
}

export interface TrajectoryComparisonResult {
  points: TrajectoryPoint[];
  variance: VarianceStatus;
  recoveryOptions: RecoveryPlanOption[];
}
