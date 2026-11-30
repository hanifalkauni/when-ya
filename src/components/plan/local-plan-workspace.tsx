'use client';

import { ArrowLeft, Compass, HardDrive, RotateCcw, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { EstimatedGoalsSection } from '@/components/plan/estimated-goals-section';
import { GoalsSection } from '@/components/plan/goals-section';
import { IncomeSection } from '@/components/plan/income-section';
import { LocalReverseCalculator } from '@/components/plan/local-reverse-calculator';
import { OutcomeSection } from '@/components/plan/outcome-section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  computeLocalPlanSummary,
  formatIDR,
  formatIsoDate,
  toUtcMidnight,
} from '@/lib/finance';
import { useLocalPlanStore } from '@/stores/local-plan-store';

export function LocalPlanWorkspace() {
  const { goals, incomes, outcomes, hasHydrated, resetSample, clearAll } = useLocalPlanStore();
  const [preselectedGoalId, setPreselectedGoalId] = useState<string | null>(null);

  const todayIso = useMemo(() => formatIsoDate(toUtcMidnight(new Date())), []);

  const summary = useMemo(
    () =>
      computeLocalPlanSummary({
        goals,
        incomes,
        outcomes,
        todayIso,
      }),
    [goals, incomes, outcomes, todayIso]
  );

  const scrollToOutcomeForGoal = (goalId: string) => {
    setPreselectedGoalId(goalId);
    const el = document.getElementById('outcome-section-anchor');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white shadow-xs">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-heading text-base sm:text-lg font-bold text-slate-900">
                  when-ya · Budget &amp; Goal Planner
                </h1>
                <Badge variant="indigo">
                  <HardDrive className="h-3 w-3" />
                  Saved in Browser
                </Badge>
              </div>
              <p className="text-xs text-slate-500">
                Simulasi income, outcome terbudget, estimasi goal, dan reverse-calculator tanpa perlu login atau DB.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={resetSample}>
              <RotateCcw className="h-3.5 w-3.5" />
              Contoh Data
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (window.confirm('Kosongkan seluruh goal, income, dan outcome di browser ini?')) {
                  clearAll();
                }
              }}
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
              Kosongkan
            </Button>
            <Link href="/">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" />
                Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {!hasHydrated ? (
          <div className="py-16 text-center text-sm text-slate-500">
            Memuat rencana lokal dari browser...
          </div>
        ) : (
          <>
            {/* Top Cashflow Summary Strip */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-slate-500">Total Income / Bln</p>
                  <p className="font-heading text-lg font-bold text-[#059669] tabular-nums mt-0.5">
                    {formatIDR(summary.totalIncome)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-slate-500">Total Outcome ({summary.outcomePercentOfIncome}%)</p>
                  <p className="font-heading text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                    {formatIDR(summary.totalOutcome)}
                  </p>
                  {summary.totalOneTimeOutcome > 0 && (
                    <p className="text-[11px] text-[#B45309] tabular-nums mt-0.5">
                      One-time: {formatIDR(summary.totalOneTimeOutcome)}
                    </p>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-slate-500">Alokasi ke Goal ({summary.goalPercentOfIncome}%)</p>
                  <p className="font-heading text-lg font-bold text-[#0F766E] tabular-nums mt-0.5">
                    {formatIDR(summary.totalGoalOutcome)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-slate-500">
                    {summary.isOverBudget ? 'Defisit Cashflow' : 'Sisa Cashflow Bebas'}
                  </p>
                  <p
                    className={`font-heading text-lg font-bold tabular-nums mt-0.5 ${
                      summary.isOverBudget ? 'text-[#E11D48]' : 'text-[#4F46E5]'
                    }`}
                  >
                    {formatIDR(summary.remainingCashflow)}
                  </p>
                  {summary.totalOneTimeOutcome > 0 && (
                    <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                      Rutin bulan depan: {formatIDR(summary.recurringRemainingCashflow)}
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Section 1: Target Financial Goals */}
            <GoalsSection
              goalBudgetMap={summary.goalBudgetMap}
              onQuickBudgetGoal={scrollToOutcomeForGoal}
            />

            {/* Section 2 & 3: Income + Outcome Side by Side on Desktop */}
            <div className="grid gap-6 lg:grid-cols-2">
              <IncomeSection totalIncome={summary.totalIncome} />
              <div id="outcome-section-anchor" className="flex flex-col">
                <OutcomeSection
                  summary={summary}
                  preselectedGoalId={preselectedGoalId}
                  onClearPreselectedGoal={() => setPreselectedGoalId(null)}
                />
              </div>
            </div>

            {/* Section 4: Estimated Target Financial Goals */}
            <EstimatedGoalsSection summary={summary} />

            {/* Section 5: Reverse-Calculator */}
            <LocalReverseCalculator summary={summary} />
          </>
        )}
      </main>
    </div>
  );
}
