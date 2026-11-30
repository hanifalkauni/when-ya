import crypto from 'node:crypto';
import { DEMO_PARTNER_TOKEN, DEMO_WORKSPACE_ID } from '@/lib/constants';
import { hashToken } from '@/server/security/crypto';
import type {
  AllocationRuleRecord,
  ContributionLogRecord,
  GoalRecord,
  RoadmapRepository,
  ShareLinkLookupRecord,
  ShareLinkRecord,
  WorkspaceInvitationRecord,
  WorkspaceRecord,
} from './types';

export { DEMO_PARTNER_TOKEN, DEMO_WORKSPACE_ID };

interface DemoStore {
  workspaces: Map<string, WorkspaceRecord>;
  goals: Map<string, GoalRecord>;
  allocationRules: Map<string, AllocationRuleRecord>;
  contributions: Map<string, ContributionLogRecord>;
  shareLinks: Map<string, ShareLinkLookupRecord>;
  invitations: Map<string, WorkspaceInvitationRecord>;
}

const globalForDemo = globalThis as unknown as { __whenYaDemoStore?: DemoStore };

function createSeededDemoStore(): DemoStore {
  const store: DemoStore = {
    workspaces: new Map(),
    goals: new Map(),
    allocationRules: new Map(),
    contributions: new Map(),
    shareLinks: new Map(),
    invitations: new Map(),
  };

  const wsId = DEMO_WORKSPACE_ID;
  store.workspaces.set(wsId, {
    id: wsId,
    name: 'Raka & Nadia Future Plan',
    currencyCode: 'IDR',
    partnerALabel: 'Raka',
    partnerBLabel: 'Nadia',
    partnerAMonthly: 4_500_000,
    partnerBMonthly: 3_000_000,
    partnerAIncome: 15_000_000,
    partnerBIncome: 11_000_000,
    contributionDay: 25,
    planStartDate: '2026-06-01',
    inflationEnabled: false,
    inflationRateBps: 400,
    createdAt: '2026-06-01T08:00:00.000Z',
  });

  const g1 = 'goal-demo-emergency';
  const g2 = 'goal-demo-wedding';
  const g3 = 'goal-demo-house';

  store.goals.set(g1, {
    id: g1,
    workspaceId: wsId,
    title: 'Emergency Fund (6 Months)',
    category: 'emergency',
    priorityRank: 1,
    targetAmount: 30_000_000,
    initialBalance: 8_000_000,
    currentBalance: 24_500_000,
    expectedAnnualYieldBps: 500,
    status: 'active',
    targetDateOverride: null,
    createdAt: '2026-06-01T08:00:00.000Z',
    milestones: [
      {
        id: 'ms-demo-1',
        goalId: g1,
        label: '3-Month Safety Cushion (50%)',
        thresholdAmount: 15_000_000,
        sortOrder: 1,
        achievedAt: '2026-08-25T00:00:00.000Z',
      },
    ],
  });

  store.goals.set(g2, {
    id: g2,
    workspaceId: wsId,
    title: 'Intimate Wedding Fund',
    category: 'wedding',
    priorityRank: 2,
    targetAmount: 100_000_000,
    initialBalance: 10_000_000,
    currentBalance: 22_000_000,
    expectedAnnualYieldBps: 525,
    status: 'active',
    targetDateOverride: '2028-04-30',
    createdAt: '2026-06-01T08:00:00.000Z',
    milestones: [
      {
        id: 'ms-demo-2',
        goalId: g2,
        label: 'Venue DP (25%)',
        thresholdAmount: 25_000_000,
        sortOrder: 1,
        achievedAt: null,
      },
      {
        id: 'ms-demo-3',
        goalId: g2,
        label: 'Catering & Vendors (50%)',
        thresholdAmount: 50_000_000,
        sortOrder: 2,
        achievedAt: null,
      },
      {
        id: 'ms-demo-4',
        goalId: g2,
        label: 'Final Settlement Ready (100%)',
        thresholdAmount: 100_000_000,
        sortOrder: 3,
        achievedAt: null,
      },
    ],
  });

  store.goals.set(g3, {
    id: g3,
    workspaceId: wsId,
    title: 'First Home Down Payment (DP)',
    category: 'housing',
    priorityRank: 3,
    targetAmount: 80_000_000,
    initialBalance: 5_000_000,
    currentBalance: 5_000_000,
    expectedAnnualYieldBps: 550,
    status: 'active',
    targetDateOverride: null,
    createdAt: '2026-06-01T08:00:00.000Z',
    milestones: [
      {
        id: 'ms-demo-5',
        goalId: g3,
        label: 'Booking Fee Ready (15%)',
        thresholdAmount: 12_000_000,
        sortOrder: 1,
        achievedAt: null,
      },
    ],
  });

  store.allocationRules.set(wsId, {
    id: 'alloc-demo-1',
    workspaceId: wsId,
    mode: 'waterfall',
    overflowStrategy: 'proportional',
    goalWeights: {
      [g1]: 5000,
      [g2]: 3500,
      [g3]: 1500,
    },
    updatedAt: '2026-06-01T08:00:00.000Z',
  });

  const seededLogs: ContributionLogRecord[] = [
    {
      id: 'log-demo-1',
      workspaceId: wsId,
      goalId: g1,
      loggedByUserId: '00000000-0000-4000-8000-000000000001',
      contributorSlot: 'partner_a',
      entryType: 'deposit',
      amount: 4_500_000,
      contributionDate: '2026-06-25',
      note: 'June RDPU auto-transfer',
      receiptStoragePath: null,
      createdAt: '2026-06-25T10:00:00.000Z',
    },
    {
      id: 'log-demo-2',
      workspaceId: wsId,
      goalId: g1,
      loggedByUserId: '00000000-0000-4000-8000-000000000002',
      contributorSlot: 'partner_b',
      entryType: 'deposit',
      amount: 3_000_000,
      contributionDate: '2026-06-26',
      note: 'June joint commitment',
      receiptStoragePath: null,
      createdAt: '2026-06-26T10:00:00.000Z',
    },
    {
      id: 'log-demo-3',
      workspaceId: wsId,
      goalId: g1,
      loggedByUserId: '00000000-0000-4000-8000-000000000001',
      contributorSlot: 'partner_a',
      entryType: 'deposit',
      amount: 4_500_000,
      contributionDate: '2026-07-25',
      note: 'July RDPU transfer',
      receiptStoragePath: null,
      createdAt: '2026-07-25T10:00:00.000Z',
    },
    {
      id: 'log-demo-4',
      workspaceId: wsId,
      goalId: g1,
      loggedByUserId: '00000000-0000-4000-8000-000000000002',
      contributorSlot: 'partner_b',
      entryType: 'deposit',
      amount: 3_000_000,
      contributionDate: '2026-07-26',
      note: 'July commitment',
      receiptStoragePath: null,
      createdAt: '2026-07-26T10:00:00.000Z',
    },
    {
      id: 'log-demo-5',
      workspaceId: wsId,
      goalId: g1,
      loggedByUserId: '00000000-0000-4000-8000-000000000001',
      contributorSlot: 'partner_a',
      entryType: 'deposit',
      amount: 1_500_000,
      contributionDate: '2026-09-25',
      note: 'Partial month after car service',
      receiptStoragePath: null,
      createdAt: '2026-09-25T10:00:00.000Z',
    },
    {
      id: 'log-demo-6',
      workspaceId: wsId,
      goalId: g2,
      loggedByUserId: '00000000-0000-4000-8000-000000000001',
      contributorSlot: 'bonus',
      entryType: 'deposit',
      amount: 12_000_000,
      contributionDate: '2026-10-15',
      note: 'Q3 project bonus for Wedding Venue',
      receiptStoragePath: null,
      createdAt: '2026-10-15T10:00:00.000Z',
    },
  ];

  for (const log of seededLogs) {
    store.contributions.set(log.id, log);
  }

  store.shareLinks.set('share-demo-1', {
    id: 'share-demo-1',
    workspaceId: wsId,
    tokenHash: hashToken(DEMO_PARTNER_TOKEN),
    passcodeHash: null,
    hasPasscode: false,
    allowSimulator: true,
    showReceipts: true,
    expiresAt: null,
    revokedAt: null,
    createdAt: '2026-06-01T08:00:00.000Z',
  });

  return store;
}

function getDemoStore(): DemoStore {
  if (!globalForDemo.__whenYaDemoStore) {
    globalForDemo.__whenYaDemoStore = createSeededDemoStore();
  }
  return globalForDemo.__whenYaDemoStore;
}

export class DemoRoadmapRepository implements RoadmapRepository {
  private readonly store = getDemoStore();

  async listWorkspacesForUser(): Promise<WorkspaceRecord[]> {
    return Array.from(this.store.workspaces.values());
  }

  async createWorkspace(
    _userId: string,
    input: Parameters<RoadmapRepository['createWorkspace']>[1]
  ): Promise<WorkspaceRecord> {
    const id = `ws-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const record: WorkspaceRecord = {
      id,
      name: input.name,
      currencyCode: 'IDR',
      partnerALabel: input.partnerALabel,
      partnerBLabel: input.partnerBLabel,
      partnerAMonthly: input.partnerAMonthly,
      partnerBMonthly: input.partnerBMonthly,
      partnerAIncome: input.partnerAIncome ?? null,
      partnerBIncome: input.partnerBIncome ?? null,
      contributionDay: input.contributionDay,
      planStartDate: now.slice(0, 10),
      inflationEnabled: input.inflationEnabled,
      inflationRateBps: input.inflationRateBps,
      createdAt: now,
    };
    this.store.workspaces.set(id, record);
    this.store.allocationRules.set(id, {
      id: `alloc-${crypto.randomUUID().slice(0, 8)}`,
      workspaceId: id,
      mode: 'waterfall',
      overflowStrategy: 'proportional',
      goalWeights: {},
      updatedAt: now,
    });
    return record;
  }

  async getWorkspace(workspaceId: string): Promise<WorkspaceRecord | null> {
    return this.store.workspaces.get(workspaceId) ?? null;
  }

  async updateWorkspace(
    workspaceId: string,
    patch: Parameters<RoadmapRepository['updateWorkspace']>[1]
  ): Promise<WorkspaceRecord | null> {
    const existing = this.store.workspaces.get(workspaceId);
    if (!existing) return null;
    const updated: WorkspaceRecord = {
      ...existing,
      ...patch,
    };
    this.store.workspaces.set(workspaceId, updated);
    return updated;
  }

  async getGoals(workspaceId: string): Promise<GoalRecord[]> {
    return Array.from(this.store.goals.values())
      .filter((g) => g.workspaceId === workspaceId && g.status !== 'archived')
      .sort((a, b) => a.priorityRank - b.priorityRank);
  }

  async createGoal(
    workspaceId: string,
    input: Parameters<RoadmapRepository['createGoal']>[1]
  ): Promise<GoalRecord> {
    const existingGoals = await this.getGoals(workspaceId);
    const nextRank = existingGoals.length + 1;
    const id = `goal-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const status = input.initialBalance >= input.targetAmount ? 'completed' : 'active';

    const goal: GoalRecord = {
      id,
      workspaceId,
      title: input.title,
      category: input.category,
      priorityRank: nextRank,
      targetAmount: input.targetAmount,
      initialBalance: input.initialBalance,
      currentBalance: input.initialBalance,
      expectedAnnualYieldBps: input.expectedAnnualYieldBps,
      status,
      targetDateOverride: input.targetDateOverride ?? null,
      createdAt: now,
      milestones: input.milestones.map((m, idx) => ({
        id: `ms-${crypto.randomUUID().slice(0, 8)}`,
        goalId: id,
        label: m.label,
        thresholdAmount: m.thresholdAmount,
        sortOrder: idx + 1,
        achievedAt: input.initialBalance >= m.thresholdAmount ? now : null,
      })),
    };

    this.store.goals.set(id, goal);
    return goal;
  }

  async updateGoal(
    workspaceId: string,
    goalId: string,
    patch: Parameters<RoadmapRepository['updateGoal']>[2]
  ): Promise<GoalRecord | null> {
    const existing = this.store.goals.get(goalId);
    if (!existing || existing.workspaceId !== workspaceId) return null;

    const now = new Date().toISOString();
    const milestones = patch.milestones
      ? patch.milestones.map((m, idx) => ({
          id: m.id ?? `ms-${crypto.randomUUID().slice(0, 8)}`,
          goalId,
          label: m.label,
          thresholdAmount: m.thresholdAmount,
          sortOrder: idx + 1,
          achievedAt: existing.currentBalance >= m.thresholdAmount ? now : null,
        }))
      : existing.milestones;

    const nextTarget = patch.targetAmount ?? existing.targetAmount;
    const derivedStatus =
      patch.status ??
      (existing.status === 'archived'
        ? 'archived'
        : existing.currentBalance >= nextTarget
          ? 'completed'
          : 'active');

    const updated: GoalRecord = {
      ...existing,
      title: patch.title ?? existing.title,
      category: patch.category ?? existing.category,
      targetAmount: nextTarget,
      expectedAnnualYieldBps: patch.expectedAnnualYieldBps ?? existing.expectedAnnualYieldBps,
      status: derivedStatus,
      targetDateOverride:
        patch.targetDateOverride !== undefined
          ? patch.targetDateOverride
          : existing.targetDateOverride,
      milestones,
    };

    this.store.goals.set(goalId, updated);
    return updated;
  }

  async reorderGoals(workspaceId: string, orderedGoalIds: string[]): Promise<GoalRecord[]> {
    orderedGoalIds.forEach((id, idx) => {
      const g = this.store.goals.get(id);
      if (g && g.workspaceId === workspaceId) {
        this.store.goals.set(id, { ...g, priorityRank: idx + 1 });
      }
    });
    return this.getGoals(workspaceId);
  }

  async deleteGoal(workspaceId: string, goalId: string): Promise<boolean> {
    const existing = this.store.goals.get(goalId);
    if (!existing || existing.workspaceId !== workspaceId) return false;
    this.store.goals.delete(goalId);

    const remaining = await this.getGoals(workspaceId);
    remaining.forEach((g, idx) => {
      this.store.goals.set(g.id, { ...g, priorityRank: idx + 1 });
    });

    const rule = this.store.allocationRules.get(workspaceId);
    if (rule) {
      const nextWeights = { ...rule.goalWeights };
      delete nextWeights[goalId];
      if (remaining.length > 0 && rule.mode === 'percentage_split') {
        const total = remaining.reduce((acc, g) => acc + (nextWeights[g.id] ?? 0), 0);
        if (total > 0) {
          let running = 0;
          remaining.forEach((g, idx) => {
            if (idx === remaining.length - 1) {
              nextWeights[g.id] = 10_000 - running;
            } else {
              const scaled = Math.round(((nextWeights[g.id] ?? 0) / total) * 10_000);
              nextWeights[g.id] = scaled;
              running += scaled;
            }
          });
        }
      }
      this.store.allocationRules.set(workspaceId, {
        ...rule,
        goalWeights: nextWeights,
        updatedAt: new Date().toISOString(),
      });
    }

    return true;
  }

  async getAllocationRule(workspaceId: string): Promise<AllocationRuleRecord | null> {
    return this.store.allocationRules.get(workspaceId) ?? null;
  }

  async updateAllocationRule(
    workspaceId: string,
    input: Parameters<RoadmapRepository['updateAllocationRule']>[1]
  ): Promise<AllocationRuleRecord> {
    const existing = this.store.allocationRules.get(workspaceId);
    const updated: AllocationRuleRecord = {
      id: existing?.id ?? `alloc-${crypto.randomUUID().slice(0, 8)}`,
      workspaceId,
      mode: input.mode,
      overflowStrategy: input.overflowStrategy,
      goalWeights: input.goalWeights,
      updatedAt: new Date().toISOString(),
    };
    this.store.allocationRules.set(workspaceId, updated);
    return updated;
  }

  async listContributions(
    workspaceId: string,
    filters?: { goalId?: string; contributorSlot?: string; month?: string; limit?: number; offset?: number }
  ): Promise<{ items: ContributionLogRecord[]; total: number }> {
    const goalsMap = new Map(
      (await this.getGoals(workspaceId)).map((g) => [g.id, g.title])
    );

    let list = Array.from(this.store.contributions.values())
      .filter((c) => c.workspaceId === workspaceId)
      .filter((c) => (!filters?.goalId ? true : c.goalId === filters.goalId))
      .filter((c) =>
        !filters?.contributorSlot ? true : c.contributorSlot === filters.contributorSlot
      )
      .filter((c) =>
        !filters?.month ? true : c.contributionDate.startsWith(filters.month)
      )
      .sort((a, b) => b.contributionDate.localeCompare(a.contributionDate))
      .map((c) => ({ ...c, goalTitle: goalsMap.get(c.goalId) ?? 'Goal' }));

    const total = list.length;
    const offset = filters?.offset ?? 0;
    const limit = filters?.limit ?? 50;
    list = list.slice(offset, offset + limit);
    return { items: list, total };
  }

  async getContributionById(
    workspaceId: string,
    logId: string
  ): Promise<ContributionLogRecord | null> {
    const log = this.store.contributions.get(logId);
    if (!log || log.workspaceId !== workspaceId) return null;
    return log;
  }

  async logContribution(
    workspaceId: string,
    userId: string | null,
    input: Parameters<RoadmapRepository['logContribution']>[2]
  ): Promise<{ log: ContributionLogRecord; updatedGoal: GoalRecord }> {
    const goal = this.store.goals.get(input.goalId);
    if (!goal || goal.workspaceId !== workspaceId) {
      throw new Error('GOAL_NOT_FOUND');
    }

    const now = new Date().toISOString();
    const log: ContributionLogRecord = {
      id: `log-${crypto.randomUUID().slice(0, 8)}`,
      workspaceId,
      goalId: input.goalId,
      loggedByUserId: userId,
      contributorSlot: input.contributorSlot,
      entryType: input.entryType,
      amount: input.amount,
      contributionDate: input.contributionDate,
      note: input.note ?? null,
      receiptStoragePath: input.receiptStoragePath ?? null,
      createdAt: now,
    };
    this.store.contributions.set(log.id, log);

    const delta = input.entryType === 'withdrawal' ? -input.amount : input.amount;
    const nextBalance = Math.max(0, goal.currentBalance + delta);
    const nextStatus =
      nextBalance >= goal.targetAmount ? 'completed' : goal.status === 'completed' ? 'active' : goal.status;

    const updatedGoal: GoalRecord = {
      ...goal,
      currentBalance: nextBalance,
      status: nextStatus,
      milestones: goal.milestones.map((m) => ({
        ...m,
        achievedAt:
          nextBalance >= m.thresholdAmount ? (m.achievedAt ?? now) : null,
      })),
    };
    this.store.goals.set(goal.id, updatedGoal);

    return { log: { ...log, goalTitle: goal.title }, updatedGoal };
  }

  async listShareLinks(workspaceId: string): Promise<ShareLinkRecord[]> {
    return Array.from(this.store.shareLinks.values())
      .filter((s) => s.workspaceId === workspaceId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toPublicShareLink);
  }

  async createShareLink(
    workspaceId: string,
    input: Parameters<RoadmapRepository['createShareLink']>[1]
  ): Promise<ShareLinkRecord> {
    const id = `share-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const record: ShareLinkLookupRecord = {
      id,
      workspaceId,
      tokenHash: input.tokenHash,
      passcodeHash: input.passcodeHash,
      hasPasscode: Boolean(input.passcodeHash),
      allowSimulator: input.allowSimulator,
      showReceipts: input.showReceipts,
      expiresAt: input.expiresAt,
      revokedAt: null,
      createdAt: now,
    };
    this.store.shareLinks.set(id, record);
    return toPublicShareLink(record);
  }

  async revokeShareLink(workspaceId: string, linkId: string): Promise<boolean> {
    const existing = this.store.shareLinks.get(linkId);
    if (!existing || existing.workspaceId !== workspaceId) return false;
    this.store.shareLinks.set(linkId, {
      ...existing,
      revokedAt: new Date().toISOString(),
    });
    return true;
  }

  async findShareLinkByTokenHash(tokenHash: string): Promise<ShareLinkLookupRecord | null> {
    for (const item of this.store.shareLinks.values()) {
      if (item.tokenHash === tokenHash) return item;
    }
    return null;
  }

  async listInvitations(workspaceId: string): Promise<WorkspaceInvitationRecord[]> {
    return Array.from(this.store.invitations.values())
      .filter((i) => i.workspaceId === workspaceId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createInvitation(
    workspaceId: string,
    input: Parameters<RoadmapRepository['createInvitation']>[1]
  ): Promise<WorkspaceInvitationRecord> {
    const id = `inv-${crypto.randomUUID().slice(0, 8)}`;
    const record: WorkspaceInvitationRecord = {
      id,
      workspaceId,
      invitedEmail: input.invitedEmail,
      partnerSlot: input.partnerSlot,
      expiresAt: input.expiresAt,
      acceptedAt: null,
      createdAt: new Date().toISOString(),
    };
    this.store.invitations.set(input.tokenHash, record);
    return record;
  }

  async acceptInvitation(tokenHash: string): Promise<WorkspaceInvitationRecord | null> {
    const inv = this.store.invitations.get(tokenHash);
    if (!inv || inv.acceptedAt) return null;
    if (new Date(inv.expiresAt).getTime() < Date.now()) return null;
    const updated: WorkspaceInvitationRecord = {
      ...inv,
      acceptedAt: new Date().toISOString(),
    };
    this.store.invitations.set(tokenHash, updated);
    return updated;
  }
}

function toPublicShareLink(record: ShareLinkLookupRecord): ShareLinkRecord {
  return {
    id: record.id,
    workspaceId: record.workspaceId,
    hasPasscode: record.hasPasscode,
    allowSimulator: record.allowSimulator,
    showReceipts: record.showReceipts,
    expiresAt: record.expiresAt,
    revokedAt: record.revokedAt,
    createdAt: record.createdAt,
  };
}
