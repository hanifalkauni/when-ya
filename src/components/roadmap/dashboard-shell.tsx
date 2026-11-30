'use client';

import {
  CalendarCheck2,
  Compass,
  HeartHandshake,
  Loader2,
  LogOut,
  Settings,
  Share2,
  Sparkles,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { authClient } from '@/lib/auth-client';
import { CheckinModal } from '@/components/checkin/checkin-modal';
import { ContributionLedger } from '@/components/checkin/contribution-ledger';
import { ReverseCalculator } from '@/components/guardrails/reverse-calculator';
import { ShareModal } from '@/components/partner/share-modal';
import { HeroSummary } from '@/components/roadmap/hero-summary';
import { PriorityMatrix } from '@/components/roadmap/priority-matrix';
import { TrajectoryChart } from '@/components/roadmap/trajectory-chart';
import { VisualRoadmap } from '@/components/roadmap/visual-roadmap';
import { WorkspaceSettingsModal } from '@/components/settings/workspace-settings-modal';
import { WhatIfDrawer } from '@/components/simulator/what-if-drawer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useRoadmapQuery } from '@/hooks/use-roadmap';
import { simulateRoadmap, type SimGoalInput } from '@/lib/finance';
import { getPresetMonthlyBonus, useSimulatorStore } from '@/stores/simulator-store';

export function DashboardShell({ initialWorkspaceId }: { initialWorkspaceId: string }) {
  const router = useRouter();
  const { data, isLoading, error } = useRoadmapQuery(initialWorkspaceId);
  const simStore = useSimulatorStore();

  const [checkinOpen, setCheckinOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const simGoals: SimGoalInput[] = useMemo(() => {
    if (!data) return [];
    return data.goals.map((g) => ({
      id: g.id,
      title: g.title,
      category: g.category,
      priorityRank: g.priorityRank,
      targetAmount: g.targetAmount,
      currentBalance: g.currentBalance,
      expectedAnnualYieldBps: g.expectedAnnualYieldBps,
      weightBps: data.allocationRule.goalWeights[g.id] ?? 0,
      targetDateOverride: g.targetDateOverride,
      milestones: g.milestones.map((m) => ({
        id: m.id,
        label: m.label,
        thresholdAmount: m.thresholdAmount,
        achievedAt: m.achievedAt,
      })),
    }));
  }, [data]);

  // Live overlay on TrajectoryChart when simulator has active edits
  const simulatedOverlay = useMemo(() => {
    if (!data || !simStore.isOpen) return undefined;
    const bonus = getPresetMonthlyBonus(simStore.activeCutPresetIds);
    const hasChanges =
      simStore.monthlyDelta !== 0 ||
      bonus !== 0 ||
      simStore.yieldOverrideBps !== null ||
      simStore.lumpSums.length > 0;
    if (!hasChanges) return undefined;

    const baseCap = data.workspace.partnerAMonthly + data.workspace.partnerBMonthly;
    const sim = simulateRoadmap(
      simGoals.map((g) => ({
        ...g,
        expectedAnnualYieldBps:
          simStore.yieldOverrideBps !== null
            ? simStore.yieldOverrideBps
            : g.expectedAnnualYieldBps,
      })),
      {
        startDate: data.simulation.startDateIso,
        monthlyCapacity: Math.max(0, baseCap + simStore.monthlyDelta + bonus),
        mode: data.allocationRule.mode,
        overflowStrategy: data.allocationRule.overflowStrategy,
        inflationEnabled: data.workspace.inflationEnabled,
        inflationRateBps: data.workspace.inflationRateBps,
        lumpSums: simStore.lumpSums,
        maxMonths: 120,
      }
    );

    return sim.timelineSnapshots.map((s) => ({
      monthIso: s.dateIso,
      simulatedBalance: s.totalBalance,
    }));
  }, [data, simGoals, simStore]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-[#0F766E]" />
          Loading your when-ya roadmap...
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center">
          <p className="font-heading text-base font-semibold text-slate-900">
            Unable to load workspace
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {error instanceof Error ? error.message : 'Workspace not found.'}
          </p>
        </div>
      </div>
    );
  }

  const { workspace, goals, allocationRule, contributions, partnerBreakdown, simulation, trajectory } =
    data;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white shadow-xs">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-heading text-base sm:text-lg font-bold text-slate-900">
                  {workspace.name}
                </h1>
                <Badge variant={data.isDemoMode ? 'indigo' : 'emerald'}>
                  {data.isDemoMode ? 'Demo Mode' : 'Neon Live'}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <HeartHandshake className="h-3 w-3 text-[#0F766E]" />
                {workspace.partnerALabel} &amp; {workspace.partnerBLabel} · Payday {workspace.contributionDay}th
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/plan">
              <Button variant="outline" size="sm">
                <Wallet className="h-4 w-4 text-[#0F766E]" />
                <span className="hidden sm:inline">Budget Planner</span>
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => simStore.open('all')}
            >
              <Sparkles className="h-4 w-4 text-[#0F766E]" />
              <span className="hidden sm:inline">What-If</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCheckinOpen(true)}
            >
              <CalendarCheck2 className="h-4 w-4" />
              <span className="hidden sm:inline">Check-in</span>
            </Button>
            <Button
              variant="indigo"
              size="sm"
              onClick={() => setShareOpen(true)}
            >
              <Share2 className="h-4 w-4" />
              Partner Mode
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Workspace settings"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings className="h-4 w-4" />
            </Button>
            {!data.isDemoMode && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Sign out"
                onClick={async () => {
                  await authClient.signOut();
                  router.push('/login');
                  router.refresh();
                }}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <HeroSummary
          workspace={workspace}
          simulation={simulation}
          trajectory={trajectory}
          onOpenSimulator={() => simStore.open('all')}
          onOpenCheckin={() => setCheckinOpen(true)}
        />

        <PriorityMatrix
          workspaceId={workspace.id}
          goals={goals}
          allocationRule={allocationRule}
          simulation={simulation}
          onSimulateGoal={(gid) => simStore.open(gid)}
        />

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <VisualRoadmap simulation={simulation} mode={allocationRule.mode} />
          </div>
          <div className="lg:col-span-6">
            <TrajectoryChart
              trajectory={trajectory}
              simulatedPoints={simulatedOverlay}
            />
          </div>
        </div>

        <ReverseCalculator workspace={workspace} goals={goals} />

        <ContributionLedger
          workspace={workspace}
          contributions={contributions}
          partnerBreakdown={partnerBreakdown}
          onOpenCheckin={() => setCheckinOpen(true)}
        />
      </main>

      <WhatIfDrawer
        workspace={workspace}
        goals={simGoals}
        mode={allocationRule.mode}
        overflowStrategy={allocationRule.overflowStrategy}
        weightMap={allocationRule.goalWeights}
        baselineSimulation={simulation}
      />

      <CheckinModal
        open={checkinOpen}
        onOpenChange={setCheckinOpen}
        workspace={workspace}
        goals={goals}
      />

      <ShareModal
        open={shareOpen}
        onOpenChange={setShareOpen}
        workspaceId={workspace.id}
        isDemoMode={data.isDemoMode}
      />

      <WorkspaceSettingsModal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        workspace={workspace}
      />
    </div>
  );
}
