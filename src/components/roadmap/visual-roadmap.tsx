'use client';

import { Calendar, CheckCircle2, CircleDot, Flag, Layers } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress, Tabs, TabsList, TabsTrigger } from '@/components/ui/primitives';
import {
  diffDaysUtc,
  formatCountdown,
  formatDisplayDate,
  formatIDR,
  type AllocationMode,
  type SimulationResult,
} from '@/lib/finance';

export function VisualRoadmap({
  simulation,
  mode,
  defaultView = 'vertical',
}: {
  simulation: SimulationResult;
  mode: AllocationMode;
  defaultView?: 'vertical' | 'gantt';
}) {
  const [view, setView] = useState<'vertical' | 'gantt'>(defaultView);

  const totalSpanDays = simulation.overallCompletionDateIso
    ? Math.max(
        30,
        diffDaysUtc(simulation.overallCompletionDateIso, simulation.startDateIso)
      )
    : 365 * 3;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Visual Milestone Roadmap</CardTitle>
          <CardDescription>
            {mode === 'waterfall'
              ? 'Sequential Waterfall: 100% focus clears Priority #1 before cascading.'
              : 'Parallel Split: funding multiple life milestones concurrently.'}
          </CardDescription>
        </div>

        <Tabs value={view} onValueChange={(v) => setView(v as 'vertical' | 'gantt')}>
          <TabsList>
            <TabsTrigger value="vertical">
              <Flag className="h-3.5 w-3.5" />
              Milestones
            </TabsTrigger>
            <TabsTrigger value="gantt">
              <Layers className="h-3.5 w-3.5" />
              Gantt Timeline
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent>
        {simulation.goals.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Add your first financial goal to generate your milestone roadmap.
          </p>
        ) : view === 'vertical' ? (
          <div className="relative space-y-5 pl-6 before:absolute before:bottom-3 before:left-[11px] before:top-3 before:w-0.5 before:bg-slate-200">
            {simulation.goals.map((goal, idx) => {
              const isDone = goal.alreadyCompleted || goal.progressPct >= 100;
              return (
                <div
                  key={goal.id}
                  className="relative rounded-xl border border-slate-200 bg-slate-50/60 p-4 transition-colors hover:bg-white"
                >
                  <span
                    className={`absolute -left-[25px] top-5 flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                      isDone
                        ? 'border-[#059669] bg-[#059669] text-white'
                        : idx === 0
                          ? 'border-[#0F766E] bg-white text-[#0F766E]'
                          : 'border-slate-300 bg-white text-slate-400'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <span className="text-[10px] font-bold">{goal.priorityRank}</span>
                    )}
                  </span>

                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-heading text-sm sm:text-base font-semibold text-slate-900">
                          {goal.title}
                        </h4>
                        <Badge variant="slate" className="capitalize">
                          {goal.category}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        {formatIDR(goal.currentBalance)} saved of{' '}
                        <span className="font-medium text-slate-700">
                          {formatIDR(goal.effectiveTarget)}
                        </span>
                        {goal.effectiveTarget > goal.targetAmount && (
                          <span className="ml-1 text-amber-700">
                            (Today&apos;s value: {formatIDR(goal.targetAmount)})
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <Badge variant={isDone ? 'emerald' : 'indigo'}>
                        <Calendar className="h-3 w-3" />
                        {goal.completedDateIso
                          ? `Target: ${formatDisplayDate(goal.completedDateIso)}`
                          : '> 50 years'}
                      </Badge>
                      <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                        {formatCountdown(goal.completedDateIso, simulation.startDateIso)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="font-medium text-slate-600">{goal.progressPct}% funded</span>
                      {goal.totalYieldEarned > 0 && (
                        <span className="text-[#0F766E]">
                          +{formatIDR(goal.totalYieldEarned, { compact: true })} est. yield
                        </span>
                      )}
                    </div>
                    <Progress value={goal.progressPct} />
                  </div>

                  {goal.milestones.length > 0 && (
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {goal.milestones.map((ms) => (
                        <div
                          key={ms.id}
                          className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-xs ${
                            ms.achieved
                              ? 'border-emerald-200 bg-emerald-50/70 text-[#0F766E]'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {ms.achieved ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                            ) : (
                              <CircleDot className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            )}
                            <span className="truncate font-medium">{ms.label}</span>
                          </div>
                          <span className="ml-2 shrink-0 tabular-nums text-[11px]">
                            {ms.achieved
                              ? 'Done'
                              : ms.projectedDateIso
                                ? formatDisplayDate(ms.projectedDateIso)
                                : formatIDR(ms.thresholdAmount, { compact: true })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-4 overflow-x-auto pb-2">
            <div className="min-w-[560px] space-y-3">
              <div className="flex justify-between text-xs text-slate-400 border-b border-slate-100 pb-2 tabular-nums">
                <span>Start: {formatDisplayDate(simulation.startDateIso)}</span>
                <span>
                  Roadmap Finish:{' '}
                  {simulation.overallCompletionDateIso
                    ? formatDisplayDate(simulation.overallCompletionDateIso)
                    : '> 50 years'}
                </span>
              </div>

              {simulation.goals.map((goal, idx) => {
                const prevGoal = idx > 0 ? simulation.goals[idx - 1] : undefined;
                const startIso =
                  mode === 'waterfall' && prevGoal?.completedDateIso
                    ? prevGoal.completedDateIso
                    : simulation.startDateIso;

                const startOffsetDays = Math.max(
                  0,
                  diffDaysUtc(startIso, simulation.startDateIso)
                );
                const endDays = goal.completedDateIso
                  ? Math.max(
                      startOffsetDays + 14,
                      diffDaysUtc(goal.completedDateIso, simulation.startDateIso)
                    )
                  : totalSpanDays;

                const leftPct = Math.min(92, (startOffsetDays / totalSpanDays) * 100);
                const widthPct = Math.max(
                  8,
                  Math.min(100 - leftPct, ((endDays - startOffsetDays) / totalSpanDays) * 100)
                );

                return (
                  <div key={goal.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">
                        #{goal.priorityRank} {goal.title}
                      </span>
                      <span className="tabular-nums text-slate-500">
                        {goal.completedDateIso
                          ? formatDisplayDate(goal.completedDateIso)
                          : '> 50 yrs'}
                      </span>
                    </div>
                    <div className="relative h-8 w-full rounded-lg bg-slate-100">
                      <div
                        className="absolute top-1 bottom-1 flex items-center justify-between rounded-md bg-gradient-to-r from-[#0F766E] to-[#059669] px-2.5 text-[11px] font-medium text-white shadow-xs transition-all"
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                        }}
                      >
                        <span className="truncate">{formatIDR(goal.targetAmount, { compact: true })}</span>
                        <span className="ml-1 shrink-0 opacity-90">{goal.progressPct}%</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
