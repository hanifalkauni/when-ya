'use client';

import { ArrowRight, CalendarCheck2, Flame, ShieldAlert, Sparkles, TrendingUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/primitives';
import {
  formatCountdown,
  formatDisplayDate,
  formatIDR,
  type SimulationResult,
  type TrajectoryComparisonResult,
} from '@/lib/finance';
import type { WorkspaceRecord } from '@/server/repositories/types';

export function HeroSummary({
  workspace,
  simulation,
  trajectory,
  onOpenSimulator,
  onOpenCheckin,
  readOnly = false,
}: {
  workspace: Pick<
    WorkspaceRecord,
    'name' | 'partnerALabel' | 'partnerBLabel' | 'partnerAMonthly' | 'partnerBMonthly' | 'inflationEnabled' | 'inflationRateBps'
  >;
  simulation: SimulationResult;
  trajectory: TrajectoryComparisonResult;
  onOpenSimulator?: () => void;
  onOpenCheckin?: () => void;
  readOnly?: boolean;
}) {
  const activeGoal =
    simulation.goals.find((g) => !g.alreadyCompleted) ?? simulation.goals[0];

  const totalTarget = simulation.goals.reduce((s, g) => s + g.effectiveTarget, 0);
  const totalSaved = simulation.goals.reduce((s, g) => s + g.currentBalance, 0);
  const overallPct =
    totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 1000) / 10) : 0;

  const monthlyTotal = workspace.partnerAMonthly + workspace.partnerBMonthly;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2 border-emerald-200/80 bg-gradient-to-br from-white via-white to-emerald-50/50">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="emerald">
                  <Flame className="h-3.5 w-3.5" />
                  {activeGoal ? `Priority #${activeGoal.priorityRank} Focus` : 'Roadmap Ready'}
                </Badge>
                {workspace.inflationEnabled && (
                  <Badge variant="amber">
                    Inflation Buffer +{(workspace.inflationRateBps / 100).toFixed(1)}% p.a.
                  </Badge>
                )}
              </div>
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-slate-900 pt-1">
                {activeGoal ? activeGoal.title : 'Set your first shared milestone'}
              </h2>
              {activeGoal && (
                <p className="text-sm text-slate-600 tabular-nums">
                  {formatIDR(activeGoal.currentBalance)} saved of{' '}
                  <span className="font-semibold text-slate-900">
                    {formatIDR(activeGoal.effectiveTarget)}
                  </span>{' '}
                  ({activeGoal.progressPct}%)
                </p>
              )}
            </div>

            {activeGoal && (
              <div className="rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-right shadow-xs">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Target Achieved
                </p>
                <p className="font-heading text-lg sm:text-xl font-bold text-[#0F766E] tabular-nums">
                  {activeGoal.completedDateIso
                    ? formatDisplayDate(activeGoal.completedDateIso)
                    : '> 50 yrs'}
                </p>
                <p className="text-xs font-medium text-slate-500 tabular-nums">
                  {formatCountdown(activeGoal.completedDateIso, simulation.startDateIso)}
                </p>
              </div>
            )}
          </div>

          {activeGoal && (
            <div className="mt-4 space-y-2">
              <Progress value={activeGoal.progressPct} className="h-3" />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
                <span>
                  Combined Monthly Saving:{' '}
                  <strong className="text-slate-800">{formatIDR(monthlyTotal)}/mo</strong> (
                  {workspace.partnerALabel} {formatIDR(workspace.partnerAMonthly, { compact: true })}{' '}
                  + {workspace.partnerBLabel}{' '}
                  {formatIDR(workspace.partnerBMonthly, { compact: true })})
                </span>
                <span>
                  Full Roadmap Finish:{' '}
                  <strong className="text-[#0F766E]">
                    {simulation.overallCompletionDateIso
                      ? formatDisplayDate(simulation.overallCompletionDateIso)
                      : '> 50 yrs'}
                  </strong>
                </span>
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {onOpenSimulator && (
              <Button onClick={onOpenSimulator} size="default">
                <Sparkles className="h-4 w-4" />
                Open What-If Simulator
              </Button>
            )}
            {!readOnly && onOpenCheckin && (
              <Button onClick={onOpenCheckin} variant="outline" size="default">
                <CalendarCheck2 className="h-4 w-4" />
                Log Monthly Check-in
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex h-full flex-col justify-between p-5 sm:p-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Overall Progress
              </span>
              <Badge
                variant={
                  trajectory.variance.kind === 'behind'
                    ? 'amber'
                    : trajectory.variance.kind === 'paused'
                      ? 'slate'
                      : 'emerald'
                }
              >
                {trajectory.variance.kind === 'behind' ? (
                  <ShieldAlert className="h-3 w-3" />
                ) : (
                  <TrendingUp className="h-3 w-3" />
                )}
                {trajectory.variance.kind === 'ahead'
                  ? 'Ahead'
                  : trajectory.variance.kind === 'behind'
                    ? 'Behind Plan'
                    : trajectory.variance.kind === 'paused'
                      ? 'Paused'
                      : 'On Track'}
              </Badge>
            </div>

            <div>
              <p className="font-heading text-3xl font-bold text-slate-900 tabular-nums">
                {overallPct}%
              </p>
              <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                {formatIDR(totalSaved)} of {formatIDR(totalTarget)} across {simulation.goals.length}{' '}
                goals
              </p>
            </div>

            <Progress value={overallPct} />
          </div>

          {trajectory.variance.kind === 'behind' && trajectory.recoveryOptions.length > 0 ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
              <p className="font-semibold text-amber-900">
                {trajectory.variance.label}
              </p>
              <p className="mt-1 text-amber-800 tabular-nums">
                Recovery option: add{' '}
                <strong>
                  +{formatIDR(trajectory.recoveryOptions[0]!.extraMonthlyNeeded)}/mo
                </strong>{' '}
                for {trajectory.recoveryOptions[0]!.durationMonths} mos to catch up.
              </p>
              {onOpenSimulator && (
                <button
                  type="button"
                  onClick={onOpenSimulator}
                  className="mt-2 inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:underline cursor-pointer"
                >
                  Simulate Catch-Up <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 tabular-nums">
              Estimated future investment yield across roadmap:{' '}
              <strong className="text-[#0F766E]">
                +{formatIDR(simulation.totalYieldEarned)}
              </strong>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
