'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  HardDrive,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { compareLocalPlans, formatIDR, formatIsoDate } from '@/lib/finance';
import { useLocalPlanStore } from '@/stores/local-plan-store';
import { AiContextExportPanel } from './ai-context-export-panel';
import { GoalsSection } from './goals-section';
import { LocalReverseCalculator } from './local-reverse-calculator';
import { PlanCard } from './plan-card';
import { PlanComparisonSection } from './plan-comparison-section';

export function LocalPlanWorkspace() {
  const {
    goals,
    plans,
    hasHydrated,
    addPlan,
    duplicatePlan,
    renamePlan,
    removePlan,
    resetSample,
    clearAll,
  } = useLocalPlanStore();

  const [quickBudgetTarget, setQuickBudgetTarget] = useState<{
    planId: string;
    goalId: string;
  } | null>(null);
  const [showAiExport, setShowAiExport] = useState(false);

  const todayIso = useMemo(() => formatIsoDate(new Date()), []);

  const comparison = useMemo(
    () => compareLocalPlans({ goals, plans, todayIso }),
    [goals, plans, todayIso]
  );

  const budgetedPlanCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const goal of goals) {
      counts[goal.id] = 0;
    }
    for (const ep of comparison.evaluatedPlans) {
      for (const est of ep.summary.estimatedGoals) {
        counts[est.goal.id] = (counts[est.goal.id] ?? 0) + 1;
      }
    }
    return counts;
  }, [goals, comparison.evaluatedPlans]);

  const totalRemainingTarget = useMemo(
    () =>
      goals.reduce(
        (sum, g) => sum + Math.max(0, g.targetAmount - g.currentBalance),
        0
      ),
    [goals]
  );

  const bestPlan = useMemo(
    () =>
      comparison.evaluatedPlans.find(
        (ep) => ep.plan.id === comparison.bestOverallPlanId
      ) ?? null,
    [comparison.evaluatedPlans, comparison.bestOverallPlanId]
  );

  const handleQuickBudgetGoal = (planId: string, goalId: string) => {
    setQuickBudgetTarget({ planId, goalId });
    const el = document.getElementById(`plan-card-${planId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleAddPlan = () => {
    const newId = addPlan();
    setTimeout(() => {
      const el = document.getElementById(`plan-card-${newId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        {/* Top Bar */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali ke Beranda
              </Link>
              <span className="text-slate-300">•</span>
              <Link
                href="/quick-simulation"
                className="text-xs font-medium text-slate-500 hover:text-[#4F46E5] hover:underline"
              >
                Quick Simulation
              </Link>
              <Badge variant="emerald">
                <HardDrive className="h-3 w-3" />
                Tersimpan di Browser (Local Memory)
              </Badge>
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Financial Goal & Multi-Plan Sandbox
            </h1>
            <p className="max-w-2xl text-sm text-slate-600">
              Susun beberapa skenario plan (Income + Outcome + Estimasi Goal) sekaligus, lalu
              bandingkan mana plan yang paling sehat dan paling cepat mencapai target financial
              goal kamu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="indigo"
              onClick={() => setShowAiExport((v) => !v)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Export AI Context
            </Button>
            <Button type="button" size="sm" onClick={handleAddPlan}>
              <Plus className="h-3.5 w-3.5" />
              Tambah Plan
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={resetSample}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Sample
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={clearAll}
              className="text-slate-600 hover:text-[#BE123C]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear All
            </Button>
          </div>
        </header>

        {hasHydrated && showAiExport ? (
          <AiContextExportPanel
            goals={goals}
            comparison={comparison}
            todayIso={todayIso}
            onClose={() => setShowAiExport(false)}
          />
        ) : null}

        {!hasHydrated ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-slate-500">
              Memuat data perencanaan dari memori browser...
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Overview KPI Strip */}
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">Target Financial Goal</p>
                    <Target className="h-4 w-4 text-[#0F766E]" />
                  </div>
                  <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                    {goals.length} Goal
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    Sisa target: {formatIDR(totalRemainingTarget)}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">Total Skenario Plan</p>
                    <Layers className="h-4 w-4 text-[#4F46E5]" />
                  </div>
                  <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                    {plans.length} Plan
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Bisa dibandingkan berdampingan
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">Plan Paling Optimal</p>
                    <Trophy className="h-4 w-4 text-[#059669]" />
                  </div>
                  <p className="mt-1.5 truncate text-lg font-bold text-[#0F766E]">
                    {bestPlan ? bestPlan.plan.name : '-'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {bestPlan
                      ? `${bestPlan.summary.estimatedGoals.length} goal aktif • Sisa ${formatIDR(bestPlan.summary.recurringRemainingCashflow)}/bln`
                      : 'Belum ada skenario aktif'}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">Alokasi Goal (Optimal)</p>
                    <Badge variant="indigo" className="px-2 py-0.5 text-[10px]">
                      {bestPlan ? `${bestPlan.summary.goalPercentOfIncome.toFixed(1)}%` : '0%'}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-xl font-bold text-[#4F46E5] tabular-nums">
                    {bestPlan ? formatIDR(bestPlan.summary.totalGoalOutcome) : formatIDR(0)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Dari total income plan optimal
                  </p>
                </CardContent>
              </Card>
            </section>

            {/* Section 1: Target Financial Goals (shared across all plans) */}
            <GoalsSection
              plans={plans.map((p) => ({ id: p.id, name: p.name }))}
              budgetedPlanCounts={budgetedPlanCounts}
              onQuickBudgetGoal={handleQuickBudgetGoal}
            />

            {/* Section 2: Side-by-Side Comparison */}
            <PlanComparisonSection comparison={comparison} />

            {/* Section 3: Repeatable Plan Sections (Income + Outcome + Estimated) */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading text-lg sm:text-xl font-semibold text-slate-900">
                    Skenario Plan (Income, Outcome & Estimasi)
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Setiap plan memiliki kombinasi sumber income, outcome, dan estimasi pencapaian
                    goal sendiri.
                  </p>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={handleAddPlan}>
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Plan Baru
                </Button>
              </div>

              <div className="space-y-5">
                {comparison.evaluatedPlans.map((ep) => (
                  <PlanCard
                    key={ep.plan.id}
                    plan={ep.plan}
                    summary={ep.summary}
                    goals={goals}
                    isBestOverall={ep.plan.id === comparison.bestOverallPlanId}
                    canDelete={plans.length > 1}
                    preselectedGoalId={
                      quickBudgetTarget?.planId === ep.plan.id
                        ? quickBudgetTarget.goalId
                        : null
                    }
                    onClearPreselectedGoal={() => setQuickBudgetTarget(null)}
                    onRename={(name) => renamePlan(ep.plan.id, name)}
                    onDuplicate={() => duplicatePlan(ep.plan.id)}
                    onRemove={() => removePlan(ep.plan.id)}
                  />
                ))}
              </div>
            </section>

            {/* Section 4: Reverse Calculator */}
            <LocalReverseCalculator evaluatedPlans={comparison.evaluatedPlans} />
          </>
        )}
      </div>
    </div>
  );
}
