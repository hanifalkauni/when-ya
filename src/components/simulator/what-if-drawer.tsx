'use client';

import { Check, Copy, Plus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Slider } from '@/components/ui/primitives';
import { useUpdateWorkspaceMutation } from '@/hooks/use-roadmap';
import {
  formatDisplayDate,
  formatIDR,
  formatTimeSavedDelta,
  simulateRoadmap,
  type AllocationMode,
  type OverflowStrategy,
  type SimGoalInput,
  type SimulationResult,
} from '@/lib/finance';
import type { WorkspaceRecord } from '@/server/repositories/types';
import {
  DISCRETIONARY_CUT_PRESETS,
  getPresetMonthlyBonus,
  useSimulatorStore,
} from '@/stores/simulator-store';

export function WhatIfDrawer({
  workspace,
  goals,
  mode,
  overflowStrategy,
  weightMap,
  baselineSimulation,
  readOnly = false,
}: {
  workspace: Pick<
    WorkspaceRecord,
    | 'id'
    | 'name'
    | 'partnerALabel'
    | 'partnerBLabel'
    | 'partnerAMonthly'
    | 'partnerBMonthly'
    | 'inflationEnabled'
    | 'inflationRateBps'
  >;
  goals: SimGoalInput[];
  mode: AllocationMode;
  overflowStrategy: OverflowStrategy;
  weightMap: Record<string, number>;
  baselineSimulation: SimulationResult;
  readOnly?: boolean;
}) {
  const {
    isOpen,
    monthlyDelta,
    yieldOverrideBps,
    activeCutPresetIds,
    lumpSums,
    selectedGoalId,
    close,
    reset,
    setMonthlyDelta,
    setYieldOverrideBps,
    toggleCutPreset,
    addLumpSum,
    removeLumpSum,
    setSelectedGoalId,
  } = useSimulatorStore();

  const updateWorkspace = useUpdateWorkspaceMutation(workspace.id);

  const [thrAmount, setThrAmount] = useState('10000000');
  const [thrMonth, setThrMonth] = useState('4');
  const [thrRecurrence, setThrRecurrence] = useState<'once' | 'annual'>('annual');
  const [thrTargetGoalId, setThrTargetGoalId] = useState<string>('follow_allocation');
  const [confirmApplyOpen, setConfirmApplyOpen] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const baseCapacity = workspace.partnerAMonthly + workspace.partnerBMonthly;
  const cutPresetBonus = getPresetMonthlyBonus(activeCutPresetIds);
  const effectiveCapacity = Math.max(0, baseCapacity + monthlyDelta + cutPresetBonus);

  const simulated = useMemo(() => {
    const adjustedGoals = goals.map((g) => ({
      ...g,
      weightBps: weightMap[g.id] ?? g.weightBps ?? 0,
      expectedAnnualYieldBps:
        yieldOverrideBps !== null ? yieldOverrideBps : g.expectedAnnualYieldBps,
    }));

    return simulateRoadmap(adjustedGoals, {
      startDate: baselineSimulation.startDateIso,
      monthlyCapacity: effectiveCapacity,
      mode,
      overflowStrategy,
      inflationEnabled: workspace.inflationEnabled,
      inflationRateBps: workspace.inflationRateBps,
      lumpSums,
    });
  }, [
    goals,
    weightMap,
    yieldOverrideBps,
    baselineSimulation.startDateIso,
    effectiveCapacity,
    mode,
    overflowStrategy,
    workspace.inflationEnabled,
    workspace.inflationRateBps,
    lumpSums,
  ]);

  if (!isOpen) return null;

  const targetBaselineGoal =
    selectedGoalId === 'all'
      ? null
      : baselineSimulation.goals.find((g) => g.id === selectedGoalId) ?? null;
  const targetSimulatedGoal =
    selectedGoalId === 'all'
      ? null
      : simulated.goals.find((g) => g.id === selectedGoalId) ?? null;

  const baselineDate = targetBaselineGoal
    ? targetBaselineGoal.completedDateIso
    : baselineSimulation.overallCompletionDateIso;
  const simulatedDate = targetSimulatedGoal
    ? targetSimulatedGoal.completedDateIso
    : simulated.overallCompletionDateIso;

  const deltaInfo = formatTimeSavedDelta(baselineDate, simulatedDate);
  const extraYield = simulated.totalYieldEarned - baselineSimulation.totalYieldEarned;

  const newTotalDelta = monthlyDelta + cutPresetBonus;
  const ratioA = baseCapacity > 0 ? workspace.partnerAMonthly / baseCapacity : 0.5;
  const previewNextA = Math.max(0, Math.round(workspace.partnerAMonthly + newTotalDelta * ratioA));
  const previewNextB = Math.max(0, effectiveCapacity - previewNextA);

  const handleApplyToPlan = async () => {
    if (newTotalDelta === 0) return;

    await updateWorkspace.mutateAsync({
      partnerAMonthly: previewNextA,
      partnerBMonthly: previewNextB,
    });
    setConfirmApplyOpen(false);
    reset();
    close();
  };

  const handleCopyWhatsApp = async () => {
    const summary = [
      `*when-ya What-If Simulation — ${workspace.name}*`,
      `Monthly Savings: ${formatIDR(baseCapacity)} -> ${formatIDR(effectiveCapacity)}`,
      `Lump Sums / THR: ${lumpSums.length > 0 ? lumpSums.map((l) => `${formatIDR(l.amount)} (${l.recurrence})`).join(', ') : 'None'}`,
      `Result: ${deltaInfo.label}`,
      `Estimated Extra Yield: +${formatIDR(Math.max(0, extraYield))}`,
    ].join('\n');

    await navigator.clipboard.writeText(summary);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-slate-900/40 backdrop-blur-[2px] sm:items-stretch"
      role="dialog"
      aria-label="What-If Accelerator Simulator"
    >
      <div className="flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl sm:max-h-screen sm:max-w-md sm:rounded-none">
        {/* Sticky Coffee-Date Comparison Header */}
        <div className="border-b border-slate-200 bg-gradient-to-br from-[#0F766E] to-[#065F46] p-5 text-white rounded-t-3xl sm:rounded-none">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-200" />
              <h3 className="font-heading text-base font-bold">What-If Accelerator</h3>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={reset}
                className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/10 cursor-pointer"
                title="Reset simulator"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={close}
                className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/10 cursor-pointer"
                aria-label="Close simulator"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 rounded-xl bg-white/12 p-3.5 backdrop-blur-xs">
            <div className="flex items-center justify-between text-xs text-emerald-100">
              <span>
                {targetBaselineGoal ? targetBaselineGoal.title : 'Full Roadmap Completion'}
              </span>
              <span className="tabular-nums">
                Baseline: {baselineDate ? formatDisplayDate(baselineDate) : '> 50 yrs'}
              </span>
            </div>
            <p className="mt-1 font-heading text-base sm:text-lg font-bold text-white tabular-nums">
              {deltaInfo.label}
            </p>
            <div className="mt-2 flex flex-wrap gap-2 text-[11px] tabular-nums">
              <span className="rounded-full bg-white/15 px-2.5 py-0.5">
                Capacity: {formatIDR(effectiveCapacity)}/mo
              </span>
              {extraYield !== 0 && (
                <span className="rounded-full bg-emerald-400/25 px-2.5 py-0.5">
                  Yield Delta: {formatIDR(extraYield, { signed: true })}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Controls */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          <div className="space-y-1.5">
            <Label htmlFor="sim-goal-select">Compare Target For</Label>
            <select
              id="sim-goal-select"
              value={selectedGoalId}
              onChange={(e) => setSelectedGoalId(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="all">Full Roadmap (All Goals)</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  #{g.priorityRank} {g.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="sim-monthly-input">Monthly Saving Adjustment</Label>
              <span className="text-sm font-bold text-[#0F766E] tabular-nums">
                {formatIDR(monthlyDelta, { signed: true })}/mo
              </span>
            </div>
            <Slider
              min={-5_000_000}
              max={15_000_000}
              step={250_000}
              value={[monthlyDelta]}
              onValueChange={([v]) => setMonthlyDelta(v ?? 0)}
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] text-slate-400 tabular-nums">-Rp 5 jt .. +Rp 15 jt</span>
              <Input
                id="sim-monthly-input"
                type="number"
                min={-5_000_000}
                max={15_000_000}
                step={100_000}
                value={monthlyDelta}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) {
                    setMonthlyDelta(Math.min(15_000_000, Math.max(-5_000_000, val)));
                  }
                }}
                aria-label="Exact monthly saving adjustment in IDR"
                className="h-8 w-36 text-right text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Discretionary Cut Quick Chips</Label>
            <div className="flex flex-wrap gap-2">
              {DISCRETIONARY_CUT_PRESETS.map((preset) => {
                const active = activeCutPresetIds.includes(preset.id);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => toggleCutPreset(preset.id)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0F766E] bg-emerald-50 text-[#0F766E]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {preset.label} (+{formatIDR(preset.monthlySaving, { compact: true })})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Expected Yield Override (% p.a.)</Label>
              <span className="text-xs font-semibold text-slate-700 tabular-nums">
                {yieldOverrideBps !== null
                  ? `${(yieldOverrideBps / 100).toFixed(1)}% p.a.`
                  : 'Use Goal Defaults'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'Default', bps: null },
                { label: 'Bank 0.5%', bps: 50 },
                { label: 'RDPU 5.0%', bps: 500 },
                { label: 'SBN 6.5%', bps: 650 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setYieldOverrideBps(opt.bps)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    yieldOverrideBps === opt.bps
                      ? 'border-[#0F766E] bg-emerald-50 text-[#0F766E]'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <Slider
              min={0}
              max={1200}
              step={50}
              value={[yieldOverrideBps ?? 500]}
              onValueChange={([v]) => setYieldOverrideBps(v ?? 500)}
            />
          </div>

          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
            <Label>Lump-Sum / Year-End Bonus (THR) Injector</Label>
            <div className="grid grid-cols-3 gap-2">
              <Input
                type="number"
                step="500000"
                min="100000"
                value={thrAmount}
                onChange={(e) => setThrAmount(e.target.value)}
                aria-label="Bonus amount in IDR"
              />
              <Input
                type="number"
                min="1"
                max="120"
                value={thrMonth}
                onChange={(e) => setThrMonth(e.target.value)}
                placeholder="Month #"
                aria-label="In how many months"
              />
              <select
                value={thrRecurrence}
                onChange={(e) => setThrRecurrence(e.target.value as 'once' | 'annual')}
                aria-label="Recurrence"
                className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-xs"
              >
                <option value="annual">Annual</option>
                <option value="once">One-time</option>
              </select>
            </div>
            <select
              value={thrTargetGoalId}
              onChange={(e) => setThrTargetGoalId(e.target.value)}
              aria-label="Target goal for bonus"
              className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="follow_allocation">Follow Allocation Mode (Waterfall / Split)</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  Direct to #{g.priorityRank} {g.title}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => {
                const amt = Number(thrAmount) || 0;
                const mo = Math.max(1, Number(thrMonth) || 1);
                if (amt > 0) {
                  addLumpSum({
                    amount: amt,
                    monthOffset: mo,
                    recurrence: thrRecurrence,
                    targetGoalId:
                      thrTargetGoalId === 'follow_allocation' ? undefined : thrTargetGoalId,
                    label: thrRecurrence === 'annual' ? 'Annual THR Bonus' : 'One-Time Bonus',
                  });
                }
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Bonus Event
            </Button>

            {lumpSums.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {lumpSums.map((ls, idx) => {
                  const targetName = ls.targetGoalId
                    ? goals.find((g) => g.id === ls.targetGoalId)?.title
                    : null;
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs border border-slate-200"
                    >
                      <span className="tabular-nums">
                        <strong>{formatIDR(ls.amount, { compact: true })}</strong> in mo #{ls.monthOffset}{' '}
                        <Badge variant="indigo" className="ml-1">
                          {ls.recurrence}
                        </Badge>
                        {targetName && (
                          <span className="ml-1 text-[11px] text-slate-500">
                            → {targetName}
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeLumpSum(idx)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Remove bonus"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="border-t border-slate-200 bg-slate-50 p-4 space-y-2.5">
          {confirmApplyOpen && !readOnly && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs space-y-2">
              <p className="font-semibold text-[#0F766E]">
                Confirm updating your live monthly plan?
              </p>
              <p className="text-slate-600 tabular-nums">
                {workspace.partnerALabel}: {formatIDR(workspace.partnerAMonthly)} →{' '}
                <strong>{formatIDR(previewNextA)}</strong> · {workspace.partnerBLabel}:{' '}
                {formatIDR(workspace.partnerBMonthly)} →{' '}
                <strong>{formatIDR(previewNextB)}</strong>
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setConfirmApplyOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="flex-1"
                  disabled={updateWorkspace.isPending}
                  onClick={handleApplyToPlan}
                >
                  {updateWorkspace.isPending ? 'Applying...' : 'Confirm Apply'}
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="flex-1" onClick={handleCopyWhatsApp}>
              {copiedSummary ? (
                <Check className="h-4 w-4 text-[#059669]" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              {copiedSummary ? 'Copied!' : 'Copy Summary'}
            </Button>
            {!readOnly && !confirmApplyOpen && (
              <Button
                className="flex-1"
                disabled={
                  (monthlyDelta === 0 && cutPresetBonus === 0) || updateWorkspace.isPending
                }
                onClick={() => setConfirmApplyOpen(true)}
              >
                Apply to Plan
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
