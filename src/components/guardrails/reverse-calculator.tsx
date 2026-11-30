'use client';

import { AlertTriangle, Calculator, CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { formatIDR } from '@/lib/finance';
import type { GoalRecord, WorkspaceRecord } from '@/server/repositories/types';

interface ReverseCalcApiResponse {
  requiredMonthly: number;
  requiredWeekly: number;
  requiredDaily: number;
  adjustedTarget: number;
  monthsRemaining: number;
  currentMonthlyCapacity: number;
  capacityDelta: number;
  exceedsIncomeGuardrail: boolean;
  incomeSharePct: number | null;
}

export function ReverseCalculator({
  workspace,
  goals,
}: {
  workspace: WorkspaceRecord;
  goals: GoalRecord[];
}) {
  const defaultGoal = goals.find((g) => g.status === 'active') ?? goals[0];
  const [selectedGoalId, setSelectedGoalId] = useState(defaultGoal?.id ?? '');
  const [targetAmount, setTargetAmount] = useState(
    String(defaultGoal?.targetAmount ?? 100_000_000)
  );
  const [currentBalance, setCurrentBalance] = useState(
    String(defaultGoal?.currentBalance ?? 20_000_000)
  );
  const [desiredDate, setDesiredDate] = useState(
    defaultGoal?.targetDateOverride ?? '2027-12-31'
  );
  const [yieldPct, setYieldPct] = useState(
    String((defaultGoal?.expectedAnnualYieldBps ?? 500) / 100)
  );
  const [includeInflation, setIncludeInflation] = useState(workspace.inflationEnabled);
  const [result, setResult] = useState<ReverseCalcApiResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setIncludeInflation(workspace.inflationEnabled);
  }, [workspace.inflationEnabled]);

  useEffect(() => {
    if (goals.length === 0) {
      if (selectedGoalId !== '') setSelectedGoalId('');
      return;
    }
    if (!goals.some((g) => g.id === selectedGoalId)) {
      const next = goals.find((g) => g.status === 'active') ?? goals[0];
      if (next) {
        setSelectedGoalId(next.id);
        setTargetAmount(String(next.targetAmount));
        setCurrentBalance(String(next.currentBalance));
        setYieldPct(String(next.expectedAnnualYieldBps / 100));
        if (next.targetDateOverride) setDesiredDate(next.targetDateOverride);
      }
    }
  }, [goals, selectedGoalId]);

  const handleGoalPreset = (gid: string) => {
    setSelectedGoalId(gid);
    const found = goals.find((g) => g.id === gid);
    if (found) {
      setTargetAmount(String(found.targetAmount));
      setCurrentBalance(String(found.currentBalance));
      setYieldPct(String(found.expectedAnnualYieldBps / 100));
      if (found.targetDateOverride) setDesiredDate(found.targetDateOverride);
    }
  };

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/workspaces/${workspace.id}/reverse-calc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goalId: selectedGoalId || undefined,
          targetAmount: Number(targetAmount) || 0,
          currentBalance: Number(currentBalance) || 0,
          desiredTargetDate: desiredDate,
          expectedAnnualYieldBps: Math.round((Number(yieldPct) || 0) * 100),
          includeWorkspaceInflation: includeInflation,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? 'Calculation error');
      }
      setResult(json as ReverseCalcApiResponse);
    } catch (err) {
      setResult(null);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to calculate.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Calculator className="h-5 w-5 text-[#0F766E]" />
          <CardTitle>Reverse-Calculator & Habit Guardrails</CardTitle>
        </div>
        <CardDescription>
          Enter a hard deadline (e.g., &ldquo;Must be ready by December 2027&rdquo;) to find your required monthly, weekly, and daily saving pace.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <form onSubmit={handleCalculate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-1.5">
            <Label htmlFor="rev-goal">Preset from Goal</Label>
            <select
              id="rev-goal"
              value={selectedGoalId}
              onChange={(e) => handleGoalPreset(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rev-target">Target (IDR)</Label>
            <Input
              id="rev-target"
              type="number"
              min="100000"
              step="500000"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rev-bal">Current Balance (IDR)</Label>
            <Input
              id="rev-bal"
              type="number"
              min="0"
              step="500000"
              value={currentBalance}
              onChange={(e) => setCurrentBalance(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rev-yield">Expected Yield (% p.a.)</Label>
            <Input
              id="rev-yield"
              type="number"
              min="0"
              max="50"
              step="0.25"
              value={yieldPct}
              onChange={(e) => setYieldPct(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rev-date">Target Date</Label>
            <Input
              id="rev-date"
              type="date"
              value={desiredDate}
              onChange={(e) => setDesiredDate(e.target.value)}
            />
          </div>

          <div className="flex flex-col justify-end gap-2">
            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={includeInflation}
                onChange={(e) => setIncludeInflation(e.target.checked)}
                className="accent-[#0F766E]"
              />
              Adjust for inflation ({(workspace.inflationRateBps / 100).toFixed(1)}%)
            </label>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? 'Calculating...' : 'Calculate Pace'}
            </Button>
          </div>
        </form>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-[#BE123C]">
            {errorMsg}
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-white p-3 border border-slate-200">
                <p className="text-xs text-slate-500">Required Monthly</p>
                <p className="font-heading text-lg font-bold text-[#0F766E] tabular-nums">
                  {formatIDR(result.requiredMonthly)}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 border border-slate-200">
                <p className="text-xs text-slate-500">Weekly Equivalent</p>
                <p className="font-heading text-lg font-bold text-slate-900 tabular-nums">
                  {formatIDR(result.requiredWeekly)}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 border border-slate-200">
                <p className="text-xs text-slate-500">Daily Equivalent</p>
                <p className="font-heading text-lg font-bold text-slate-900 tabular-nums">
                  {formatIDR(result.requiredDaily)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                {result.capacityDelta <= 0 ? (
                  <Badge variant="emerald">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Achievable with {formatIDR(Math.abs(result.capacityDelta))}/mo to spare
                  </Badge>
                ) : (
                  <Badge variant="amber">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Needs +{formatIDR(result.capacityDelta)}/mo above current capacity
                  </Badge>
                )}

                {result.exceedsIncomeGuardrail && result.incomeSharePct !== null && (
                  <Badge variant="rose">
                    Guardrail: {result.incomeSharePct}% of combined income (&gt;60%)
                  </Badge>
                )}
              </div>

              <span className="text-slate-500 tabular-nums">
                {result.monthsRemaining} mos remaining · Target value:{' '}
                {formatIDR(result.adjustedTarget)}
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
