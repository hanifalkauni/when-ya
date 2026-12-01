'use client';

import { AlertTriangle, ArrowRight, Calculator, CheckCircle2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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
import {
  calculateRequiredMonthlySavings,
  FinanceError,
  formatIDR,
  formatIsoDate,
  monthsBetweenUtc,
  toUtcMidnight,
  type EvaluatedScenarioPlan,
} from '@/lib/finance';
import { useLocalPlanStore } from '@/stores/local-plan-store';

export function LocalReverseCalculator({
  evaluatedPlans,
}: {
  evaluatedPlans: EvaluatedScenarioPlan[];
}) {
  const { goals, upsertGoalOutcome } = useLocalPlanStore();

  const [targetPlanId, setTargetPlanId] = useState(
    evaluatedPlans[0]?.plan.id ?? ''
  );
  const activePlan =
    evaluatedPlans.find((ep) => ep.plan.id === targetPlanId) ??
    evaluatedPlans[0] ??
    null;
  const totalIncome = activePlan?.summary.totalIncome ?? 0;
  const goalBudgetMap = activePlan?.summary.goalBudgetMap;

  const [selectedGoalId, setSelectedGoalId] = useState(goals[0]?.id ?? 'custom');
  const [targetAmount, setTargetAmount] = useState(
    String(goals[0]?.targetAmount ?? 50_000_000)
  );
  const [currentBalance, setCurrentBalance] = useState(
    String(goals[0]?.currentBalance ?? 0)
  );
  const [yieldPct, setYieldPct] = useState(
    String((goals[0]?.expectedAnnualYieldBps ?? 500) / 100)
  );
  const [hardDeadline, setHardDeadline] = useState('2028-12-31');
  const [appliedFeedback, setAppliedFeedback] = useState(false);

  useEffect(() => {
    if (selectedGoalId === 'custom') return;
    const found = goals.find((g) => g.id === selectedGoalId);
    if (found) {
      setTargetAmount(String(found.targetAmount));
      setCurrentBalance(String(found.currentBalance));
      setYieldPct(String(found.expectedAnnualYieldBps / 100));
    } else if (goals[0]) {
      setSelectedGoalId(goals[0].id);
      setTargetAmount(String(goals[0].targetAmount));
      setCurrentBalance(String(goals[0].currentBalance));
      setYieldPct(String(goals[0].expectedAnnualYieldBps / 100));
    } else {
      setSelectedGoalId('custom');
    }
  }, [goals, selectedGoalId]);

  const calculation = useMemo(() => {
    const parsedTarget = Math.round(Number(targetAmount) || 0);
    const parsedBalance = Math.max(0, Math.round(Number(currentBalance) || 0));
    const parsedYieldBps = Math.min(5000, Math.max(0, Math.round((Number(yieldPct) || 0) * 100)));

    if (!hardDeadline) {
      return { ok: false as const, error: 'Pilih tanggal hard deadline.' };
    }

    const todayIso = formatIsoDate(toUtcMidnight(new Date()));
    const monthsRemaining = monthsBetweenUtc(todayIso, hardDeadline);

    try {
      const result = calculateRequiredMonthlySavings({
        targetAmount: parsedTarget,
        currentBalance: parsedBalance,
        monthsRemaining,
        expectedAnnualYieldBps: parsedYieldBps,
      });

      const pctOfIncome =
        totalIncome > 0
          ? Math.round((result.requiredMonthly / totalIncome) * 1000) / 10
          : null;

      const currentGoalBudget =
        selectedGoalId !== 'custom' ? (goalBudgetMap?.[selectedGoalId] ?? 0) : 0;

      const deltaVsCurrentOutcome = result.requiredMonthly - currentGoalBudget;

      return {
        ok: true as const,
        result,
        monthsRemaining: Math.max(0, Math.round(monthsRemaining * 10) / 10),
        pctOfIncome,
        currentGoalBudget,
        deltaVsCurrentOutcome,
      };
    } catch (err) {
      if (err instanceof FinanceError) {
        return { ok: false as const, error: err.message };
      }
      return { ok: false as const, error: 'Input tidak valid untuk perhitungan.' };
    }
  }, [
    targetAmount,
    currentBalance,
    yieldPct,
    hardDeadline,
    totalIncome,
    goalBudgetMap,
    selectedGoalId,
  ]);

  const handleApplyToOutcome = () => {
    if (!calculation.ok || selectedGoalId === 'custom' || !activePlan) return;
    upsertGoalOutcome(
      activePlan.plan.id,
      selectedGoalId,
      calculation.result.requiredMonthly
    );
    setAppliedFeedback(true);
    setTimeout(() => setAppliedFeedback(false), 2000);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calculator className="h-5 w-5 text-[#0F766E]" />
          5. Reverse-Calculator (Hard Deadline)
        </CardTitle>
        <CardDescription>
          Masukkan tanggal hard deadline untuk mengetahui berapa uang yang harus disisihkan per bulan, minggu, dan hari agar target goal tercapai tepat waktu.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5">
            <Label htmlFor="local-rev-goal">Pilih Goal</Label>
            <select
              id="local-rev-goal"
              value={selectedGoalId}
              onChange={(e) => setSelectedGoalId(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
              <option value="custom">Custom Target</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="local-rev-target">Target (IDR)</Label>
            <Input
              id="local-rev-target"
              type="number"
              min="100000"
              step="500000"
              value={targetAmount}
              onChange={(e) => {
                setSelectedGoalId('custom');
                setTargetAmount(e.target.value);
              }}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="local-rev-bal">Saldo Saat Ini (IDR)</Label>
            <Input
              id="local-rev-bal"
              type="number"
              min="0"
              step="500000"
              value={currentBalance}
              onChange={(e) => {
                setSelectedGoalId('custom');
                setCurrentBalance(e.target.value);
              }}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="local-rev-yield">Imbal Hasil (% p.a.)</Label>
            <Input
              id="local-rev-yield"
              type="number"
              min="0"
              max="50"
              step="0.25"
              value={yieldPct}
              onChange={(e) => {
                setSelectedGoalId('custom');
                setYieldPct(e.target.value);
              }}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="local-rev-deadline">Hard Deadline Date</Label>
            <Input
              id="local-rev-deadline"
              type="date"
              value={hardDeadline}
              onChange={(e) => setHardDeadline(e.target.value)}
            />
          </div>
        </div>

        {!calculation.ok ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-[#BE123C]">
            {calculation.error}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-white p-3 border border-slate-200">
                <p className="text-xs text-slate-500">Perlu Disisihkan / Bulan</p>
                <p className="font-heading text-lg font-bold text-[#0F766E] tabular-nums">
                  {formatIDR(calculation.result.requiredMonthly)}
                </p>
                {calculation.pctOfIncome !== null && (
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {calculation.pctOfIncome}% dari total income
                  </p>
                )}
              </div>

              <div className="rounded-lg bg-white p-3 border border-slate-200">
                <p className="text-xs text-slate-500">Setara Per Minggu</p>
                <p className="font-heading text-lg font-bold text-slate-900 tabular-nums">
                  {formatIDR(calculation.result.requiredWeekly)}
                </p>
              </div>

              <div className="rounded-lg bg-white p-3 border border-slate-200">
                <p className="text-xs text-slate-500">Setara Per Hari</p>
                <p className="font-heading text-lg font-bold text-slate-900 tabular-nums">
                  {formatIDR(calculation.result.requiredDaily)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {selectedGoalId !== 'custom' && calculation.currentGoalBudget > 0 ? (
                  calculation.deltaVsCurrentOutcome <= 0 ? (
                    <Badge variant="emerald">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Budget Outcome saat ini ({formatIDR(calculation.currentGoalBudget)}) sudah cukup
                    </Badge>
                  ) : (
                    <Badge variant="amber">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Perlu +{formatIDR(calculation.deltaVsCurrentOutcome)}/bln dari budget saat ini
                    </Badge>
                  )
                ) : (
                  <Badge variant="slate" className="tabular-nums">
                    Sisa waktu: {calculation.monthsRemaining} bulan
                  </Badge>
                )}

                {calculation.pctOfIncome !== null && calculation.pctOfIncome > 60 && (
                  <Badge variant="rose">
                    Guardrail: {calculation.pctOfIncome}% dari income (&gt;60%)
                  </Badge>
                )}
              </div>

              {selectedGoalId !== 'custom' &&
                calculation.result.requiredMonthly > 0 &&
                activePlan && (
                  <div className="flex flex-wrap items-center gap-2">
                    {evaluatedPlans.length > 1 && (
                      <select
                        value={activePlan.plan.id}
                        onChange={(e) => setTargetPlanId(e.target.value)}
                        aria-label="Pilih plan tujuan untuk reserve calculator"
                        className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                      >
                        {evaluatedPlans.map((ep) => (
                          <option key={ep.plan.id} value={ep.plan.id}>
                            Ke: {ep.plan.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <Button size="sm" onClick={handleApplyToOutcome}>
                      {appliedFeedback ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Diterapkan ke {activePlan.plan.name}
                        </>
                      ) : (
                        <>
                          Terapkan ke {activePlan.plan.name} <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </Button>
                  </div>
                )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
