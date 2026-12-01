'use client';

import { ArrowRightCircle, Check, Pencil, Plus, Target, Trash2, X } from 'lucide-react';
import { useState } from 'react';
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
import { Progress } from '@/components/ui/primitives';
import { formatIDR, type GoalCategory, type LocalGoal } from '@/lib/finance';
import { useLocalPlanStore } from '@/stores/local-plan-store';

const CATEGORIES: GoalCategory[] = [
  'emergency',
  'wedding',
  'housing',
  'education',
  'travel',
  'custom',
];

export function GoalsSection({
  plans,
  budgetedPlanCounts,
  onQuickBudgetGoal,
}: {
  plans: { id: string; name: string }[];
  budgetedPlanCounts: Record<string, number>;
  onQuickBudgetGoal: (planId: string, goalId: string) => void;
}) {
  const { goals, addGoal, updateGoal, removeGoal } = useLocalPlanStore();
  const [quickPlanId, setQuickPlanId] = useState<string>(plans[0]?.id ?? '');
  const resolvedQuickPlanId = plans.some((p) => p.id === quickPlanId)
    ? quickPlanId
    : (plans[0]?.id ?? '');

  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalCategory>('custom');
  const [targetAmount, setTargetAmount] = useState('50000000');
  const [currentBalance, setCurrentBalance] = useState('0');
  const [yieldPct, setYieldPct] = useState('5.0');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTarget, setEditTarget] = useState('');
  const [editBalance, setEditBalance] = useState('');
  const [editYield, setEditYield] = useState('');

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const safeTitle = title.trim();
    const safeTarget = Math.max(100_000, Math.round(Number(targetAmount) || 0));
    const safeBalance = Math.max(0, Math.round(Number(currentBalance) || 0));
    const safeYieldBps = Math.min(5000, Math.max(0, Math.round((Number(yieldPct) || 0) * 100)));
    if (!safeTitle) return;

    addGoal({
      title: safeTitle,
      category,
      targetAmount: safeTarget,
      currentBalance: safeBalance,
      expectedAnnualYieldBps: safeYieldBps,
    });
    setTitle('');
    setTargetAmount('50000000');
    setCurrentBalance('0');
    setYieldPct('5.0');
    setShowAddForm(false);
  };

  const startEdit = (goal: LocalGoal) => {
    setEditingId(goal.id);
    setEditTitle(goal.title);
    setEditTarget(String(goal.targetAmount));
    setEditBalance(String(goal.currentBalance));
    setEditYield(String(goal.expectedAnnualYieldBps / 100));
  };

  const saveEdit = (id: string) => {
    const safeTitle = editTitle.trim();
    if (!safeTitle) return;
    updateGoal(id, {
      title: safeTitle,
      targetAmount: Math.max(100_000, Math.round(Number(editTarget) || 0)),
      currentBalance: Math.max(0, Math.round(Number(editBalance) || 0)),
      expectedAnnualYieldBps: Math.min(
        5000,
        Math.max(0, Math.round((Number(editYield) || 0) * 100))
      ),
    });
    setEditingId(null);
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5 text-[#0F766E]" />
            1. Target Financial Goals
          </CardTitle>
          <CardDescription>
            Tambahkan satu atau lebih target finansial yang ingin dicapai.
          </CardDescription>
        </div>
        <Button size="sm" onClick={() => setShowAddForm((prev) => !prev)}>
          <Plus className="h-4 w-4" />
          Add Goal
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {showAddForm && (
          <form
            onSubmit={handleAddGoal}
            className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
                <Label htmlFor="local-goal-title">Nama Goal</Label>
                <Input
                  id="local-goal-title"
                  required
                  placeholder="cth. Dana DP Rumah"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="local-goal-cat">Kategori</Label>
                <select
                  id="local-goal-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as GoalCategory)}
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm capitalize"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="local-goal-target">Target (IDR)</Label>
                <Input
                  id="local-goal-target"
                  type="number"
                  min="100000"
                  step="500000"
                  required
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="local-goal-bal">Saldo Awal (IDR)</Label>
                <Input
                  id="local-goal-bal"
                  type="number"
                  min="0"
                  step="500000"
                  value={currentBalance}
                  onChange={(e) => setCurrentBalance(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="w-40 space-y-1.5">
                <Label htmlFor="local-goal-yield">Imbal Hasil (% p.a.)</Label>
                <Input
                  id="local-goal-yield"
                  type="number"
                  min="0"
                  max="50"
                  step="0.25"
                  value={yieldPct}
                  onChange={(e) => setYieldPct(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowAddForm(false)}>
                  Batal
                </Button>
                <Button type="submit" size="sm">
                  Simpan Goal
                </Button>
              </div>
            </div>
          </form>
        )}

        {goals.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
            Belum ada target financial goal. Klik <strong>Add Goal</strong> untuk mulai.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {goals.map((goal) => {
              const budgetedCount = budgetedPlanCounts[goal.id] ?? 0;
              const isBudgeted = budgetedCount > 0;
              const pct =
                goal.targetAmount > 0
                  ? Math.min(100, Math.round((goal.currentBalance / goal.targetAmount) * 1000) / 10)
                  : 100;

              if (editingId === goal.id) {
                return (
                  <div
                    key={goal.id}
                    className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3"
                  >
                    <Input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      aria-label="Edit goal title"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <Input
                        type="number"
                        min="100000"
                        step="500000"
                        value={editTarget}
                        onChange={(e) => setEditTarget(e.target.value)}
                        aria-label="Edit target amount"
                      />
                      <Input
                        type="number"
                        min="0"
                        step="500000"
                        value={editBalance}
                        onChange={(e) => setEditBalance(e.target.value)}
                        aria-label="Edit current balance"
                      />
                      <Input
                        type="number"
                        min="0"
                        max="50"
                        step="0.25"
                        value={editYield}
                        onChange={(e) => setEditYield(e.target.value)}
                        aria-label="Edit annual yield percent"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                        <X className="h-3.5 w-3.5" /> Batal
                      </Button>
                      <Button size="sm" onClick={() => saveEdit(goal.id)}>
                        <Check className="h-3.5 w-3.5" /> Simpan
                      </Button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={goal.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 transition-colors hover:border-slate-300"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="font-heading text-sm sm:text-base font-semibold text-slate-900 truncate">
                          {goal.title}
                        </h4>
                        <Badge variant="slate" className="capitalize">
                          {goal.category}
                        </Badge>
                        {goal.expectedAnnualYieldBps > 0 && (
                          <Badge variant="emerald">
                            {(goal.expectedAnnualYieldBps / 100).toFixed(1)}% p.a.
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        Terkumpul <strong className="text-slate-800">{formatIDR(goal.currentBalance)}</strong>{' '}
                        dari <strong className="text-slate-800">{formatIDR(goal.targetAmount)}</strong> ({pct}%)
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${goal.title}`}
                        onClick={() => startEdit(goal)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Hapus ${goal.title}`}
                        onClick={() => removeGoal(goal.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  </div>

                  <Progress value={pct} />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    {isBudgeted ? (
                      <Badge variant="emerald" className="tabular-nums">
                        Di-budget di {budgetedCount}/{plans.length} plan
                      </Badge>
                    ) : (
                      <Badge variant="amber">Belum masuk Plan mana pun</Badge>
                    )}

                    {plans.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        {plans.length > 1 && (
                          <select
                            value={resolvedQuickPlanId}
                            onChange={(e) => setQuickPlanId(e.target.value)}
                            aria-label={`Pilih plan tujuan untuk ${goal.title}`}
                            className="h-7 max-w-[140px] rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                          >
                            {plans.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            resolvedQuickPlanId &&
                            onQuickBudgetGoal(resolvedQuickPlanId, goal.id)
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
                        >
                          Masukkan ke Outcome <ArrowRightCircle className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
