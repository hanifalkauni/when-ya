'use client';

import { AlertTriangle, PieChart, Plus, Trash2 } from 'lucide-react';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { formatIDR, type LocalPlanSummary } from '@/lib/finance';
import { useLocalPlanStore } from '@/stores/local-plan-store';

export function OutcomeSection({
  summary,
  preselectedGoalId,
  onClearPreselectedGoal,
}: {
  summary: LocalPlanSummary;
  preselectedGoalId: string | null;
  onClearPreselectedGoal: () => void;
}) {
  const { goals, outcomes, addOutcome, updateOutcome, removeOutcome } = useLocalPlanStore();

  const [entryMode, setEntryMode] = useState<'expense' | 'goal'>('expense');
  const [title, setTitle] = useState('');
  const [goalId, setGoalId] = useState(goals[0]?.id ?? '');
  const [amount, setAmount] = useState('');

  useEffect(() => {
    if (preselectedGoalId && goals.some((g) => g.id === preselectedGoalId)) {
      setEntryMode('goal');
      setGoalId(preselectedGoalId);
      const suggested = Math.max(
        500_000,
        Math.round(Math.max(0, summary.remainingCashflow) / 2 / 100_000) * 100_000
      );
      setAmount(String(suggested));
      onClearPreselectedGoal();
    }
  }, [preselectedGoalId, goals, summary.remainingCashflow, onClearPreselectedGoal]);

  useEffect(() => {
    if (goals.length > 0 && !goals.some((g) => g.id === goalId)) {
      setGoalId(goals[0]!.id);
    }
  }, [goals, goalId]);

  const handleAddOutcome = (e: React.FormEvent) => {
    e.preventDefault();
    const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
    if (safeAmount <= 0) return;

    if (entryMode === 'goal') {
      const targetGoal = goals.find((g) => g.id === goalId);
      if (!targetGoal) return;
      addOutcome({
        title: targetGoal.title,
        type: 'goal',
        goalId: targetGoal.id,
        amount: safeAmount,
      });
    } else {
      const safeTitle = title.trim();
      if (!safeTitle) return;
      addOutcome({
        title: safeTitle,
        type: 'expense',
        amount: safeAmount,
      });
      setTitle('');
    }
    setAmount('');
  };

  const expenseBarPct = Math.min(100, summary.expensePercentOfIncome);
  const goalBarPct = Math.min(Math.max(0, 100 - expenseBarPct), summary.goalPercentOfIncome);

  return (
    <Card className="flex flex-col justify-between">
      <div>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <PieChart className="h-5 w-5 text-[#4F46E5]" />
              3. Outcome &amp; Goal Budgeting
            </CardTitle>
            <CardDescription>
              Alokasikan pengeluaran rutin maupun tabungan target financial goal agar persentase dari income terlihat jelas.
            </CardDescription>
          </div>
          <Badge variant={summary.isOverBudget ? 'rose' : 'indigo'} className="tabular-nums shrink-0">
            {summary.outcomePercentOfIncome}% Terpakai
          </Badge>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Stacked Income Allocation Progress Bar */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
              <span className="text-slate-600">
                Expenses: <strong className="text-slate-900">{summary.expensePercentOfIncome}%</strong> ·
                Goals: <strong className="text-[#0F766E]">{summary.goalPercentOfIncome}%</strong>
              </span>
              <span
                className={`font-semibold ${
                  summary.isOverBudget ? 'text-[#E11D48]' : 'text-[#059669]'
                }`}
              >
                {summary.isOverBudget
                  ? `Defisit ${formatIDR(Math.abs(summary.remainingCashflow))}`
                  : `Sisa Bebas: ${formatIDR(summary.remainingCashflow)}`}
              </span>
            </div>

            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="bg-slate-600 transition-all duration-300"
                style={{ width: `${expenseBarPct}%` }}
                title={`Expenses ${summary.expensePercentOfIncome}%`}
              />
              <div
                className="bg-[#059669] transition-all duration-300"
                style={{ width: `${goalBarPct}%` }}
                title={`Financial Goals ${summary.goalPercentOfIncome}%`}
              />
            </div>

            {summary.isOverBudget && (
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#E11D48]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Total outcome melebihi total income bulanan Anda.
              </p>
            )}
          </div>

          {/* Add Outcome Form */}
          <form onSubmit={handleAddOutcome} className="rounded-xl border border-slate-200 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Tabs
                value={entryMode}
                onValueChange={(v) => setEntryMode(v as 'expense' | 'goal')}
              >
                <TabsList>
                  <TabsTrigger value="expense">Pengeluaran Biasa</TabsTrigger>
                  <TabsTrigger value="goal">Target Financial Goal</TabsTrigger>
                </TabsList>
              </Tabs>

              {summary.totalIncome > 0 && (
                <div className="flex items-center gap-1">
                  {[10, 20, 30].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        setAmount(
                          String(Math.round((summary.totalIncome * pct) / 100 / 10_000) * 10_000)
                        )
                      }
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-12">
              <div className="sm:col-span-6">
                {entryMode === 'goal' ? (
                  <>
                    <Label htmlFor="local-out-goal" className="sr-only">
                      Pilih Financial Goal
                    </Label>
                    <select
                      id="local-out-goal"
                      value={goalId}
                      onChange={(e) => setGoalId(e.target.value)}
                      disabled={goals.length === 0}
                      className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                      {goals.length === 0 ? (
                        <option value="">Buat goal dulu di Section 1</option>
                      ) : (
                        goals.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.title}
                          </option>
                        ))
                      )}
                    </select>
                  </>
                ) : (
                  <>
                    <Label htmlFor="local-out-title" className="sr-only">
                      Nama Pengeluaran
                    </Label>
                    <Input
                      id="local-out-title"
                      required
                      placeholder="Pengeluaran (cth. Cicilan / Makan)"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </>
                )}
              </div>

              <div className="sm:col-span-4">
                <Label htmlFor="local-out-amount" className="sr-only">
                  Nominal Outcome (IDR)
                </Label>
                <Input
                  id="local-out-amount"
                  type="number"
                  min="1000"
                  step="100000"
                  required
                  placeholder="Budget (IDR)"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>

              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={entryMode === 'goal' && goals.length === 0}
                >
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
            </div>
          </form>

          {/* Outcome List */}
          {outcomes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
              Belum ada item outcome. Tambahkan pengeluaran atau goal ke outcome.
            </p>
          ) : (
            <div className="space-y-2">
              {summary.outcomesWithPercent.map((item) => {
                const isGoal = item.type === 'goal';
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                      isGoal
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="min-w-0 flex-1 flex items-center gap-2">
                      <Badge variant={isGoal ? 'emerald' : 'slate'} className="shrink-0">
                        {isGoal ? 'Goal' : 'Expense'}
                      </Badge>
                      <span className="truncate text-sm font-medium text-slate-900">
                        {item.goalTitle ?? item.title}
                      </span>
                      <Badge variant="indigo" className="tabular-nums shrink-0">
                        {item.percentOfIncome}%
                      </Badge>
                    </div>

                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min="0"
                        step="100000"
                        value={item.amount}
                        aria-label={`Budget ${item.title}`}
                        onChange={(e) =>
                          updateOutcome(item.id, {
                            amount: Math.max(0, Math.round(Number(e.target.value) || 0)),
                          })
                        }
                        className="h-8 w-36 text-right text-xs font-semibold tabular-nums bg-white"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Hapus ${item.title}`}
                        onClick={() => removeOutcome(item.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </div>

      <div className="border-t border-slate-100 px-5 py-3.5 sm:px-6 flex items-center justify-between bg-slate-50 rounded-b-2xl">
        <span className="text-xs font-medium text-slate-600">
          Total Outcome ({summary.outcomePercentOfIncome}% dari Income)
        </span>
        <span className="font-heading text-base font-bold text-slate-900 tabular-nums">
          {formatIDR(summary.totalOutcome)}
        </span>
      </div>
    </Card>
  );
}
