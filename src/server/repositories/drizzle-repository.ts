import { and, asc, desc, eq, isNull, ne } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  allocationRules,
  contributionLogs,
  financialGoals,
  goalMilestones,
  shareLinks,
  workspaceInvitations,
  workspaceMembers,
  workspaces,
} from '@/db/schema';
import type { AllocationMode, GoalCategory, OverflowStrategy } from '@/lib/finance';
import type {
  AllocationRuleRecord,
  ContributionLogRecord,
  GoalMilestoneRecord,
  GoalRecord,
  RoadmapRepository,
  ShareLinkLookupRecord,
  ShareLinkRecord,
  WorkspaceInvitationRecord,
  WorkspaceRecord,
} from './types';

function mapWorkspace(row: typeof workspaces.$inferSelect): WorkspaceRecord {
  return {
    id: row.id,
    name: row.name,
    currencyCode: row.currencyCode,
    partnerALabel: row.partnerALabel,
    partnerBLabel: row.partnerBLabel,
    partnerAMonthly: row.partnerAMonthly,
    partnerBMonthly: row.partnerBMonthly,
    partnerAIncome: row.partnerAIncome ?? null,
    partnerBIncome: row.partnerBIncome ?? null,
    contributionDay: row.contributionDay,
    planStartDate: String(row.planStartDate).slice(0, 10),
    inflationEnabled: row.inflationEnabled,
    inflationRateBps: row.inflationRateBps,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapMilestone(row: typeof goalMilestones.$inferSelect): GoalMilestoneRecord {
  return {
    id: row.id,
    goalId: row.goalId,
    label: row.label,
    thresholdAmount: row.thresholdAmount,
    sortOrder: row.sortOrder,
    achievedAt: row.achievedAt ? row.achievedAt.toISOString() : null,
  };
}

function mapGoal(
  row: typeof financialGoals.$inferSelect,
  milestones: GoalMilestoneRecord[]
): GoalRecord {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    title: row.title,
    category: row.category as GoalCategory,
    priorityRank: row.priorityRank,
    targetAmount: row.targetAmount,
    initialBalance: row.initialBalance,
    currentBalance: row.currentBalance,
    expectedAnnualYieldBps: row.expectedAnnualYieldBps,
    status: row.status as GoalRecord['status'],
    targetDateOverride: row.targetDateOverride
      ? String(row.targetDateOverride).slice(0, 10)
      : null,
    milestones,
    createdAt: row.createdAt.toISOString(),
  };
}

export class DrizzleRoadmapRepository implements RoadmapRepository {
  async listWorkspacesForUser(userId: string): Promise<WorkspaceRecord[]> {
    const db = getDb();
    const rows = await db
      .select({ workspace: workspaces })
      .from(workspaces)
      .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, workspaces.id))
      .where(eq(workspaceMembers.userId, userId))
      .orderBy(asc(workspaces.createdAt));

    return rows.map((r) => mapWorkspace(r.workspace));
  }

  async createWorkspace(
    userId: string,
    input: Parameters<RoadmapRepository['createWorkspace']>[1]
  ): Promise<WorkspaceRecord> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const [ws] = await tx
        .insert(workspaces)
        .values({
          name: input.name,
          partnerALabel: input.partnerALabel,
          partnerBLabel: input.partnerBLabel,
          partnerAMonthly: input.partnerAMonthly,
          partnerBMonthly: input.partnerBMonthly,
          partnerAIncome: input.partnerAIncome ?? null,
          partnerBIncome: input.partnerBIncome ?? null,
          contributionDay: input.contributionDay,
          inflationEnabled: input.inflationEnabled,
          inflationRateBps: input.inflationRateBps,
        })
        .returning();

      if (!ws) throw new Error('Failed to create workspace');

      await tx.insert(workspaceMembers).values({
        workspaceId: ws.id,
        userId,
        role: 'owner',
        partnerSlot: 'partner_a',
      });

      await tx.insert(allocationRules).values({
        workspaceId: ws.id,
        mode: 'waterfall',
        overflowStrategy: 'proportional',
        goalWeights: {},
      });

      return mapWorkspace(ws);
    });
  }

  async getWorkspace(workspaceId: string): Promise<WorkspaceRecord | null> {
    const db = getDb();
    const [ws] = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);
    return ws ? mapWorkspace(ws) : null;
  }

  async updateWorkspace(
    workspaceId: string,
    patch: Parameters<RoadmapRepository['updateWorkspace']>[1]
  ): Promise<WorkspaceRecord | null> {
    const db = getDb();
    const [updated] = await db
      .update(workspaces)
      .set({
        ...patch,
        updatedAt: new Date(),
      })
      .where(eq(workspaces.id, workspaceId))
      .returning();
    return updated ? mapWorkspace(updated) : null;
  }

  async getGoals(workspaceId: string): Promise<GoalRecord[]> {
    const db = getDb();
    const goalRows = await db
      .select()
      .from(financialGoals)
      .where(
        and(
          eq(financialGoals.workspaceId, workspaceId),
          ne(financialGoals.status, 'archived')
        )
      )
      .orderBy(asc(financialGoals.priorityRank));

    if (goalRows.length === 0) return [];

    const allMilestones = await db
      .select()
      .from(goalMilestones)
      .innerJoin(financialGoals, eq(goalMilestones.goalId, financialGoals.id))
      .where(eq(financialGoals.workspaceId, workspaceId))
      .orderBy(asc(goalMilestones.sortOrder));

    const milestoneMap = new Map<string, GoalMilestoneRecord[]>();
    for (const row of allMilestones) {
      const list = milestoneMap.get(row.goal_milestones.goalId) ?? [];
      list.push(mapMilestone(row.goal_milestones));
      milestoneMap.set(row.goal_milestones.goalId, list);
    }

    return goalRows.map((g) => mapGoal(g, milestoneMap.get(g.id) ?? []));
  }

  async createGoal(
    workspaceId: string,
    input: Parameters<RoadmapRepository['createGoal']>[1]
  ): Promise<GoalRecord> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: financialGoals.id })
        .from(financialGoals)
        .where(
          and(
            eq(financialGoals.workspaceId, workspaceId),
            ne(financialGoals.status, 'archived')
          )
        );

      const nextRank = existing.length + 1;
      const status = input.initialBalance >= input.targetAmount ? 'completed' : 'active';

      const [goal] = await tx
        .insert(financialGoals)
        .values({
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
        })
        .returning();

      if (!goal) throw new Error('Failed to create goal');

      let insertedMilestones: GoalMilestoneRecord[] = [];
      if (input.milestones.length > 0) {
        const msRows = await tx
          .insert(goalMilestones)
          .values(
            input.milestones.map((m, idx) => ({
              goalId: goal.id,
              label: m.label,
              thresholdAmount: m.thresholdAmount,
              sortOrder: idx + 1,
              achievedAt: input.initialBalance >= m.thresholdAmount ? new Date() : null,
            }))
          )
          .returning();
        insertedMilestones = msRows.map(mapMilestone);
      }

      return mapGoal(goal, insertedMilestones);
    });
  }

  async updateGoal(
    workspaceId: string,
    goalId: string,
    patch: Parameters<RoadmapRepository['updateGoal']>[2]
  ): Promise<GoalRecord | null> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(financialGoals)
        .where(and(eq(financialGoals.id, goalId), eq(financialGoals.workspaceId, workspaceId)))
        .limit(1);

      if (!existing) return null;

      const nextTarget = patch.targetAmount ?? existing.targetAmount;
      const derivedStatus =
        patch.status ??
        (existing.status === 'archived'
          ? 'archived'
          : existing.currentBalance >= nextTarget
            ? 'completed'
            : 'active');

      const [updated] = await tx
        .update(financialGoals)
        .set({
          title: patch.title ?? existing.title,
          category: patch.category ?? existing.category,
          targetAmount: nextTarget,
          expectedAnnualYieldBps:
            patch.expectedAnnualYieldBps ?? existing.expectedAnnualYieldBps,
          status: derivedStatus,
          targetDateOverride:
            patch.targetDateOverride !== undefined
              ? patch.targetDateOverride
              : existing.targetDateOverride,
          updatedAt: new Date(),
        })
        .where(eq(financialGoals.id, goalId))
        .returning();

      if (!updated) return null;

      if (patch.milestones) {
        await tx.delete(goalMilestones).where(eq(goalMilestones.goalId, goalId));
        if (patch.milestones.length > 0) {
          await tx.insert(goalMilestones).values(
            patch.milestones.map((m, idx) => ({
              goalId,
              label: m.label,
              thresholdAmount: m.thresholdAmount,
              sortOrder: idx + 1,
              achievedAt: existing.currentBalance >= m.thresholdAmount ? new Date() : null,
            }))
          );
        }
      }

      const msRows = await tx
        .select()
        .from(goalMilestones)
        .where(eq(goalMilestones.goalId, goalId))
        .orderBy(asc(goalMilestones.sortOrder));

      return mapGoal(updated, msRows.map(mapMilestone));
    });
  }

  async reorderGoals(workspaceId: string, orderedGoalIds: string[]): Promise<GoalRecord[]> {
    const db = getDb();
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedGoalIds.length; i++) {
        const gid = orderedGoalIds[i]!;
        await tx
          .update(financialGoals)
          .set({ priorityRank: i + 1, updatedAt: new Date() })
          .where(and(eq(financialGoals.id, gid), eq(financialGoals.workspaceId, workspaceId)));
      }
    });
    return this.getGoals(workspaceId);
  }

  async deleteGoal(workspaceId: string, goalId: string): Promise<boolean> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const deleted = await tx
        .delete(financialGoals)
        .where(and(eq(financialGoals.id, goalId), eq(financialGoals.workspaceId, workspaceId)))
        .returning({ id: financialGoals.id });

      if (deleted.length === 0) return false;

      const remaining = await tx
        .select()
        .from(financialGoals)
        .where(
          and(
            eq(financialGoals.workspaceId, workspaceId),
            ne(financialGoals.status, 'archived')
          )
        )
        .orderBy(asc(financialGoals.priorityRank));

      for (let i = 0; i < remaining.length; i++) {
        await tx
          .update(financialGoals)
          .set({ priorityRank: i + 1 })
          .where(eq(financialGoals.id, remaining[i]!.id));
      }

      const [rule] = await tx
        .select()
        .from(allocationRules)
        .where(eq(allocationRules.workspaceId, workspaceId))
        .limit(1);

      if (rule) {
        const nextWeights = { ...(rule.goalWeights ?? {}) };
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
        await tx
          .update(allocationRules)
          .set({ goalWeights: nextWeights, updatedAt: new Date() })
          .where(eq(allocationRules.workspaceId, workspaceId));
      }

      return true;
    });
  }

  async getAllocationRule(workspaceId: string): Promise<AllocationRuleRecord | null> {
    const db = getDb();
    const [rule] = await db
      .select()
      .from(allocationRules)
      .where(eq(allocationRules.workspaceId, workspaceId))
      .limit(1);

    if (!rule) return null;
    return {
      id: rule.id,
      workspaceId: rule.workspaceId,
      mode: rule.mode as AllocationMode,
      overflowStrategy: rule.overflowStrategy as OverflowStrategy,
      goalWeights: rule.goalWeights ?? {},
      updatedAt: rule.updatedAt.toISOString(),
    };
  }

  async updateAllocationRule(
    workspaceId: string,
    input: Parameters<RoadmapRepository['updateAllocationRule']>[1]
  ): Promise<AllocationRuleRecord> {
    const db = getDb();
    const [updated] = await db
      .insert(allocationRules)
      .values({
        workspaceId,
        mode: input.mode,
        overflowStrategy: input.overflowStrategy,
        goalWeights: input.goalWeights,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: allocationRules.workspaceId,
        set: {
          mode: input.mode,
          overflowStrategy: input.overflowStrategy,
          goalWeights: input.goalWeights,
          updatedAt: new Date(),
        },
      })
      .returning();

    if (!updated) throw new Error('Failed to update allocation rule');
    return {
      id: updated.id,
      workspaceId: updated.workspaceId,
      mode: updated.mode as AllocationMode,
      overflowStrategy: updated.overflowStrategy as OverflowStrategy,
      goalWeights: updated.goalWeights ?? {},
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async listContributions(
    workspaceId: string,
    filters?: { goalId?: string; contributorSlot?: string; month?: string; limit?: number; offset?: number }
  ): Promise<{ items: ContributionLogRecord[]; total: number }> {
    const db = getDb();
    const rows = await db
      .select({
        log: contributionLogs,
        goalTitle: financialGoals.title,
      })
      .from(contributionLogs)
      .innerJoin(financialGoals, eq(contributionLogs.goalId, financialGoals.id))
      .where(eq(contributionLogs.workspaceId, workspaceId))
      .orderBy(desc(contributionLogs.contributionDate), desc(contributionLogs.createdAt));

    const filtered = rows
      .filter((r) => (!filters?.goalId ? true : r.log.goalId === filters.goalId))
      .filter((r) =>
        !filters?.contributorSlot ? true : r.log.contributorSlot === filters.contributorSlot
      )
      .filter((r) =>
        !filters?.month ? true : String(r.log.contributionDate).startsWith(filters.month)
      );

    const total = filtered.length;
    const offset = filters?.offset ?? 0;
    const limit = filters?.limit ?? 50;
    const sliced = filtered.slice(offset, offset + limit).map((r) => ({
      id: r.log.id,
      workspaceId: r.log.workspaceId,
      goalId: r.log.goalId,
      goalTitle: r.goalTitle,
      loggedByUserId: r.log.loggedByUserId ?? null,
      contributorSlot: r.log.contributorSlot as ContributionLogRecord['contributorSlot'],
      entryType: r.log.entryType as ContributionLogRecord['entryType'],
      amount: r.log.amount,
      contributionDate: String(r.log.contributionDate).slice(0, 10),
      note: r.log.note ?? null,
      receiptStoragePath: r.log.receiptStoragePath ?? null,
      createdAt: r.log.createdAt.toISOString(),
    }));

    return { items: sliced, total };
  }

  async getContributionById(
    workspaceId: string,
    logId: string
  ): Promise<ContributionLogRecord | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(contributionLogs)
      .where(and(eq(contributionLogs.id, logId), eq(contributionLogs.workspaceId, workspaceId)))
      .limit(1);

    if (!row) return null;
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      goalId: row.goalId,
      loggedByUserId: row.loggedByUserId ?? null,
      contributorSlot: row.contributorSlot as ContributionLogRecord['contributorSlot'],
      entryType: row.entryType as ContributionLogRecord['entryType'],
      amount: row.amount,
      contributionDate: String(row.contributionDate).slice(0, 10),
      note: row.note ?? null,
      receiptStoragePath: row.receiptStoragePath ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async logContribution(
    workspaceId: string,
    userId: string | null,
    input: Parameters<RoadmapRepository['logContribution']>[2]
  ): Promise<{ log: ContributionLogRecord; updatedGoal: GoalRecord }> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const [goal] = await tx
        .select()
        .from(financialGoals)
        .where(and(eq(financialGoals.id, input.goalId), eq(financialGoals.workspaceId, workspaceId)))
        .limit(1);

      if (!goal) {
        throw new Error('GOAL_NOT_FOUND');
      }

      const [inserted] = await tx
        .insert(contributionLogs)
        .values({
          workspaceId,
          goalId: input.goalId,
          loggedByUserId: userId,
          contributorSlot: input.contributorSlot,
          entryType: input.entryType,
          amount: input.amount,
          contributionDate: input.contributionDate,
          note: input.note ?? null,
          receiptStoragePath: input.receiptStoragePath ?? null,
        })
        .returning();

      if (!inserted) throw new Error('Failed to insert contribution log');

      const delta = input.entryType === 'withdrawal' ? -input.amount : input.amount;
      const nextBalance = Math.max(0, goal.currentBalance + delta);
      const nextStatus =
        nextBalance >= goal.targetAmount
          ? 'completed'
          : goal.status === 'completed'
            ? 'active'
            : goal.status;

      const [updatedGoalRow] = await tx
        .update(financialGoals)
        .set({
          currentBalance: nextBalance,
          status: nextStatus,
          updatedAt: new Date(),
        })
        .where(eq(financialGoals.id, goal.id))
        .returning();

      const msRows = await tx
        .select()
        .from(goalMilestones)
        .where(eq(goalMilestones.goalId, goal.id))
        .orderBy(asc(goalMilestones.sortOrder));

      const now = new Date();
      const updatedMilestones: GoalMilestoneRecord[] = [];
      for (const ms of msRows) {
        if (nextBalance >= ms.thresholdAmount && !ms.achievedAt) {
          const [updMs] = await tx
            .update(goalMilestones)
            .set({ achievedAt: now })
            .where(eq(goalMilestones.id, ms.id))
            .returning();
          updatedMilestones.push(mapMilestone(updMs ?? ms));
        } else if (nextBalance < ms.thresholdAmount && ms.achievedAt) {
          const [updMs] = await tx
            .update(goalMilestones)
            .set({ achievedAt: null })
            .where(eq(goalMilestones.id, ms.id))
            .returning();
          updatedMilestones.push(mapMilestone(updMs ?? ms));
        } else {
          updatedMilestones.push(mapMilestone(ms));
        }
      }

      return {
        log: {
          id: inserted.id,
          workspaceId: inserted.workspaceId,
          goalId: inserted.goalId,
          goalTitle: goal.title,
          loggedByUserId: inserted.loggedByUserId ?? null,
          contributorSlot: inserted.contributorSlot as ContributionLogRecord['contributorSlot'],
          entryType: inserted.entryType as ContributionLogRecord['entryType'],
          amount: inserted.amount,
          contributionDate: String(inserted.contributionDate).slice(0, 10),
          note: inserted.note ?? null,
          receiptStoragePath: inserted.receiptStoragePath ?? null,
          createdAt: inserted.createdAt.toISOString(),
        },
        updatedGoal: mapGoal(updatedGoalRow ?? goal, updatedMilestones),
      };
    });
  }

  async listShareLinks(workspaceId: string): Promise<ShareLinkRecord[]> {
    const db = getDb();
    const rows = await db
      .select()
      .from(shareLinks)
      .where(eq(shareLinks.workspaceId, workspaceId))
      .orderBy(desc(shareLinks.createdAt));

    return rows.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      hasPasscode: Boolean(r.passcodeHash),
      allowSimulator: r.allowSimulator,
      showReceipts: r.showReceipts,
      expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
      revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async createShareLink(
    workspaceId: string,
    input: Parameters<RoadmapRepository['createShareLink']>[1]
  ): Promise<ShareLinkRecord> {
    const db = getDb();
    const [row] = await db
      .insert(shareLinks)
      .values({
        workspaceId,
        tokenHash: input.tokenHash,
        passcodeHash: input.passcodeHash,
        allowSimulator: input.allowSimulator,
        showReceipts: input.showReceipts,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      })
      .returning();

    if (!row) throw new Error('Failed to create share link');
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      hasPasscode: Boolean(row.passcodeHash),
      allowSimulator: row.allowSimulator,
      showReceipts: row.showReceipts,
      expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
      revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async revokeShareLink(workspaceId: string, linkId: string): Promise<boolean> {
    const db = getDb();
    const res = await db
      .update(shareLinks)
      .set({ revokedAt: new Date() })
      .where(and(eq(shareLinks.id, linkId), eq(shareLinks.workspaceId, workspaceId)))
      .returning({ id: shareLinks.id });
    return res.length > 0;
  }

  async findShareLinkByTokenHash(tokenHash: string): Promise<ShareLinkLookupRecord | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(shareLinks)
      .where(eq(shareLinks.tokenHash, tokenHash))
      .limit(1);

    if (!row) return null;
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      tokenHash: row.tokenHash,
      passcodeHash: row.passcodeHash ?? null,
      hasPasscode: Boolean(row.passcodeHash),
      allowSimulator: row.allowSimulator,
      showReceipts: row.showReceipts,
      expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
      revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async listInvitations(workspaceId: string): Promise<WorkspaceInvitationRecord[]> {
    const db = getDb();
    const rows = await db
      .select()
      .from(workspaceInvitations)
      .where(eq(workspaceInvitations.workspaceId, workspaceId))
      .orderBy(desc(workspaceInvitations.createdAt));

    return rows.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      invitedEmail: r.invitedEmail,
      partnerSlot: r.partnerSlot as 'partner_a' | 'partner_b',
      expiresAt: r.expiresAt.toISOString(),
      acceptedAt: r.acceptedAt ? r.acceptedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async createInvitation(
    workspaceId: string,
    input: Parameters<RoadmapRepository['createInvitation']>[1]
  ): Promise<WorkspaceInvitationRecord> {
    const db = getDb();
    const [row] = await db
      .insert(workspaceInvitations)
      .values({
        workspaceId,
        invitedEmail: input.invitedEmail,
        partnerSlot: input.partnerSlot,
        tokenHash: input.tokenHash,
        expiresAt: new Date(input.expiresAt),
      })
      .returning();

    if (!row) throw new Error('Failed to create invitation');
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      invitedEmail: row.invitedEmail,
      partnerSlot: row.partnerSlot as 'partner_a' | 'partner_b',
      expiresAt: row.expiresAt.toISOString(),
      acceptedAt: row.acceptedAt ? row.acceptedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async acceptInvitation(
    tokenHash: string,
    userId: string
  ): Promise<WorkspaceInvitationRecord | null> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const [inv] = await tx
        .select()
        .from(workspaceInvitations)
        .where(
          and(
            eq(workspaceInvitations.tokenHash, tokenHash),
            isNull(workspaceInvitations.acceptedAt)
          )
        )
        .limit(1);

      if (!inv || inv.expiresAt.getTime() < Date.now()) {
        return null;
      }

      const existingMembers = await tx
        .select()
        .from(workspaceMembers)
        .where(eq(workspaceMembers.workspaceId, inv.workspaceId));

      const alreadyMember = existingMembers.some((m) => m.userId === userId);
      const slotTakenByOther = existingMembers.some(
        (m) => m.partnerSlot === inv.partnerSlot && m.userId !== userId
      );

      if (!alreadyMember && slotTakenByOther) {
        return null;
      }

      if (!alreadyMember) {
        await tx
          .insert(workspaceMembers)
          .values({
            workspaceId: inv.workspaceId,
            userId,
            role: 'partner',
            partnerSlot: inv.partnerSlot,
          });
      }

      const [updated] = await tx
        .update(workspaceInvitations)
        .set({ acceptedAt: new Date() })
        .where(eq(workspaceInvitations.id, inv.id))
        .returning();

      if (!updated) return null;
      return {
        id: updated.id,
        workspaceId: updated.workspaceId,
        invitedEmail: updated.invitedEmail,
        partnerSlot: updated.partnerSlot as 'partner_a' | 'partner_b',
        expiresAt: updated.expiresAt.toISOString(),
        acceptedAt: updated.acceptedAt ? updated.acceptedAt.toISOString() : null,
        createdAt: updated.createdAt.toISOString(),
      };
    });
  }
}
