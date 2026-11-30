import { isDatabaseConfigured } from '@/db';
import {
  computeTrajectoryComparison,
  formatIsoDate,
  simulateRoadmap,
  toUtcMidnight,
  type SimGoalInput,
} from '@/lib/finance';
import { DemoRoadmapRepository } from './demo-repository';
import { DrizzleRoadmapRepository } from './drizzle-repository';
import type {
  ContributionLogRecord,
  PartnerBreakdown,
  RoadmapPayload,
  RoadmapRepository,
} from './types';

export * from './types';
export { DEMO_PARTNER_TOKEN, DEMO_WORKSPACE_ID } from './demo-repository';

const demoRepo = new DemoRoadmapRepository();
const drizzleRepo = new DrizzleRoadmapRepository();

export function getRepository(): RoadmapRepository {
  return isDatabaseConfigured() ? drizzleRepo : demoRepo;
}

export function computePartnerBreakdown(
  contributions: ContributionLogRecord[],
  todayIso: string
): PartnerBreakdown {
  const currentMonth = todayIso.slice(0, 7);
  let partnerATotal = 0;
  let partnerBTotal = 0;
  let jointTotal = 0;
  let bonusTotal = 0;
  let partnerAMonthlyActualCurrentMonth = 0;
  let partnerBMonthlyActualCurrentMonth = 0;

  for (const log of contributions) {
    const signed = log.entryType === 'withdrawal' ? -log.amount : log.amount;
    if (log.contributorSlot === 'partner_a') {
      partnerATotal += signed;
      if (log.contributionDate.startsWith(currentMonth)) {
        partnerAMonthlyActualCurrentMonth += signed;
      }
    } else if (log.contributorSlot === 'partner_b') {
      partnerBTotal += signed;
      if (log.contributionDate.startsWith(currentMonth)) {
        partnerBMonthlyActualCurrentMonth += signed;
      }
    } else if (log.contributorSlot === 'joint') {
      jointTotal += signed;
    } else if (log.contributorSlot === 'bonus') {
      bonusTotal += signed;
    }
  }

  return {
    partnerATotal,
    partnerBTotal,
    jointTotal,
    bonusTotal,
    partnerAMonthlyActualCurrentMonth,
    partnerBMonthlyActualCurrentMonth,
  };
}

export async function buildRoadmapPayload(
  repo: RoadmapRepository,
  workspaceId: string
): Promise<RoadmapPayload | null> {
  const workspace = await repo.getWorkspace(workspaceId);
  if (!workspace) return null;

  const [goals, allocationRuleRow, contribResult] = await Promise.all([
    repo.getGoals(workspaceId),
    repo.getAllocationRule(workspaceId),
    repo.listContributions(workspaceId, { limit: 200 }),
  ]);

  const allocationRule = allocationRuleRow ?? {
    id: 'default',
    workspaceId,
    mode: 'waterfall' as const,
    overflowStrategy: 'proportional' as const,
    goalWeights: {},
    updatedAt: workspace.createdAt,
  };

  const todayIso = formatIsoDate(toUtcMidnight(new Date()));
  const monthlyCapacity = workspace.partnerAMonthly + workspace.partnerBMonthly;

  const simGoals: SimGoalInput[] = goals.map((g) => ({
    id: g.id,
    title: g.title,
    category: g.category,
    priorityRank: g.priorityRank,
    targetAmount: g.targetAmount,
    initialBalance: g.initialBalance,
    currentBalance: g.currentBalance,
    expectedAnnualYieldBps: g.expectedAnnualYieldBps,
    weightBps: allocationRule.goalWeights[g.id] ?? 0,
    targetDateOverride: g.targetDateOverride,
    milestones: g.milestones.map((m) => ({
      id: m.id,
      label: m.label,
      thresholdAmount: m.thresholdAmount,
      achievedAt: m.achievedAt,
    })),
  }));

  const simConfig = {
    monthlyCapacity,
    mode: allocationRule.mode,
    overflowStrategy: allocationRule.overflowStrategy,
    inflationEnabled: workspace.inflationEnabled,
    inflationRateBps: workspace.inflationRateBps,
    lumpSums: [],
  };

  const simulation = simulateRoadmap(simGoals, {
    ...simConfig,
    startDate: todayIso,
  });

  const trajectory = computeTrajectoryComparison({
    goals: simGoals,
    config: simConfig,
    planStartDateIso: workspace.planStartDate,
    todayIso,
    contributions: contribResult.items.map((c) => ({
      dateIso: c.contributionDate,
      entryType: c.entryType,
      amount: c.amount,
    })),
  });

  return {
    workspace,
    goals,
    allocationRule,
    contributions: contribResult.items,
    partnerBreakdown: computePartnerBreakdown(contribResult.items, todayIso),
    simulation,
    trajectory,
    isDemoMode: !isDatabaseConfigured(),
  };
}
