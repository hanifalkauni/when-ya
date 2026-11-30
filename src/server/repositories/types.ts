import type {
  AllocationMode,
  GoalCategory,
  OverflowStrategy,
  SimulationResult,
  TrajectoryComparisonResult,
} from '@/lib/finance';

export interface WorkspaceRecord {
  id: string;
  name: string;
  currencyCode: string;
  partnerALabel: string;
  partnerBLabel: string;
  partnerAMonthly: number;
  partnerBMonthly: number;
  partnerAIncome: number | null;
  partnerBIncome: number | null;
  contributionDay: number;
  planStartDate: string;
  inflationEnabled: boolean;
  inflationRateBps: number;
  createdAt: string;
}

export interface GoalMilestoneRecord {
  id: string;
  goalId: string;
  label: string;
  thresholdAmount: number;
  sortOrder: number;
  achievedAt: string | null;
}

export interface GoalRecord {
  id: string;
  workspaceId: string;
  title: string;
  category: GoalCategory;
  priorityRank: number;
  targetAmount: number;
  initialBalance: number;
  currentBalance: number;
  expectedAnnualYieldBps: number;
  status: 'active' | 'completed' | 'archived';
  targetDateOverride: string | null;
  milestones: GoalMilestoneRecord[];
  createdAt: string;
}

export interface AllocationRuleRecord {
  id: string;
  workspaceId: string;
  mode: AllocationMode;
  overflowStrategy: OverflowStrategy;
  goalWeights: Record<string, number>;
  updatedAt: string;
}

export interface ContributionLogRecord {
  id: string;
  workspaceId: string;
  goalId: string;
  goalTitle?: string;
  loggedByUserId: string | null;
  contributorSlot: 'partner_a' | 'partner_b' | 'joint' | 'bonus';
  entryType: 'deposit' | 'withdrawal' | 'yield_adjustment';
  amount: number;
  contributionDate: string;
  note: string | null;
  receiptStoragePath: string | null;
  createdAt: string;
}

export interface ShareLinkRecord {
  id: string;
  workspaceId: string;
  hasPasscode: boolean;
  allowSimulator: boolean;
  showReceipts: boolean;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface ShareLinkLookupRecord extends ShareLinkRecord {
  tokenHash: string;
  passcodeHash: string | null;
}

export interface WorkspaceInvitationRecord {
  id: string;
  workspaceId: string;
  invitedEmail: string;
  partnerSlot: 'partner_a' | 'partner_b';
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
}

export interface PartnerBreakdown {
  partnerATotal: number;
  partnerBTotal: number;
  jointTotal: number;
  bonusTotal: number;
  partnerAMonthlyActualCurrentMonth: number;
  partnerBMonthlyActualCurrentMonth: number;
}

export interface RoadmapPayload {
  workspace: WorkspaceRecord;
  goals: GoalRecord[];
  allocationRule: AllocationRuleRecord;
  contributions: ContributionLogRecord[];
  partnerBreakdown: PartnerBreakdown;
  simulation: SimulationResult;
  trajectory: TrajectoryComparisonResult;
  isDemoMode: boolean;
}

export interface PartnerViewPayload {
  workspace: Pick<
    WorkspaceRecord,
    | 'id'
    | 'name'
    | 'currencyCode'
    | 'partnerALabel'
    | 'partnerBLabel'
    | 'partnerAMonthly'
    | 'partnerBMonthly'
    | 'contributionDay'
    | 'planStartDate'
    | 'inflationEnabled'
    | 'inflationRateBps'
  >;
  goals: GoalRecord[];
  allocationRule: AllocationRuleRecord;
  contributions: ContributionLogRecord[];
  partnerBreakdown: PartnerBreakdown;
  simulation: SimulationResult;
  trajectory: TrajectoryComparisonResult;
  permissions: {
    allowSimulator: boolean;
    showReceipts: boolean;
  };
}

export interface RoadmapRepository {
  listWorkspacesForUser(userId: string): Promise<WorkspaceRecord[]>;
  createWorkspace(
    userId: string,
    input: {
      name: string;
      partnerALabel: string;
      partnerBLabel: string;
      partnerAMonthly: number;
      partnerBMonthly: number;
      partnerAIncome?: number | null;
      partnerBIncome?: number | null;
      contributionDay: number;
      inflationEnabled: boolean;
      inflationRateBps: number;
    }
  ): Promise<WorkspaceRecord>;
  getWorkspace(workspaceId: string): Promise<WorkspaceRecord | null>;
  updateWorkspace(
    workspaceId: string,
    patch: Partial<{
      name: string;
      partnerALabel: string;
      partnerBLabel: string;
      partnerAMonthly: number;
      partnerBMonthly: number;
      partnerAIncome: number | null;
      partnerBIncome: number | null;
      contributionDay: number;
      planStartDate: string;
      inflationEnabled: boolean;
      inflationRateBps: number;
    }>
  ): Promise<WorkspaceRecord | null>;

  getGoals(workspaceId: string): Promise<GoalRecord[]>;
  createGoal(
    workspaceId: string,
    input: {
      title: string;
      category: GoalCategory;
      targetAmount: number;
      initialBalance: number;
      expectedAnnualYieldBps: number;
      targetDateOverride?: string | null;
      milestones: { label: string; thresholdAmount: number }[];
    }
  ): Promise<GoalRecord>;
  updateGoal(
    workspaceId: string,
    goalId: string,
    patch: Partial<{
      title: string;
      category: GoalCategory;
      targetAmount: number;
      expectedAnnualYieldBps: number;
      status: 'active' | 'completed' | 'archived';
      targetDateOverride: string | null;
      milestones: { id?: string; label: string; thresholdAmount: number }[];
    }>
  ): Promise<GoalRecord | null>;
  reorderGoals(workspaceId: string, orderedGoalIds: string[]): Promise<GoalRecord[]>;
  deleteGoal(workspaceId: string, goalId: string): Promise<boolean>;

  getAllocationRule(workspaceId: string): Promise<AllocationRuleRecord | null>;
  updateAllocationRule(
    workspaceId: string,
    input: {
      mode: AllocationMode;
      overflowStrategy: OverflowStrategy;
      goalWeights: Record<string, number>;
    }
  ): Promise<AllocationRuleRecord>;

  listContributions(
    workspaceId: string,
    filters?: { goalId?: string; contributorSlot?: string; month?: string; limit?: number; offset?: number }
  ): Promise<{ items: ContributionLogRecord[]; total: number }>;
  getContributionById(workspaceId: string, logId: string): Promise<ContributionLogRecord | null>;
  logContribution(
    workspaceId: string,
    userId: string | null,
    input: {
      goalId: string;
      contributorSlot: 'partner_a' | 'partner_b' | 'joint' | 'bonus';
      entryType: 'deposit' | 'withdrawal' | 'yield_adjustment';
      amount: number;
      contributionDate: string;
      note?: string | null;
      receiptStoragePath?: string | null;
    }
  ): Promise<{ log: ContributionLogRecord; updatedGoal: GoalRecord }>;

  listShareLinks(workspaceId: string): Promise<ShareLinkRecord[]>;
  createShareLink(
    workspaceId: string,
    input: {
      tokenHash: string;
      passcodeHash: string | null;
      allowSimulator: boolean;
      showReceipts: boolean;
      expiresAt: string | null;
    }
  ): Promise<ShareLinkRecord>;
  revokeShareLink(workspaceId: string, linkId: string): Promise<boolean>;
  findShareLinkByTokenHash(tokenHash: string): Promise<ShareLinkLookupRecord | null>;

  listInvitations(workspaceId: string): Promise<WorkspaceInvitationRecord[]>;
  createInvitation(
    workspaceId: string,
    input: {
      invitedEmail: string;
      partnerSlot: 'partner_a' | 'partner_b';
      tokenHash: string;
      expiresAt: string;
    }
  ): Promise<WorkspaceInvitationRecord>;
  acceptInvitation(tokenHash: string, userId: string): Promise<WorkspaceInvitationRecord | null>;
}
