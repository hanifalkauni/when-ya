'use client';

import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';
import { Progress, Tabs, TabsList, TabsTrigger } from '@/components/ui/primitives';
import {
  useCreateGoalMutation,
  useDeleteGoalMutation,
  useReorderGoalsMutation,
  useUpdateAllocationMutation,
  useUpdateGoalMutation,
} from '@/hooks/use-roadmap';
import {
  formatCountdown,
  formatDisplayDate,
  formatIDR,
  type AllocationMode,
  type GoalCategory,
  type OverflowStrategy,
  type SimulationResult,
} from '@/lib/finance';
import type { AllocationRuleRecord, GoalRecord } from '@/server/repositories/types';

const CATEGORY_OPTIONS: GoalCategory[] = [
  'emergency',
  'wedding',
  'housing',
  'education',
  'travel',
  'custom',
];

export function PriorityMatrix({
  workspaceId,
  goals,
  allocationRule,
  simulation,
  onSimulateGoal,
}: {
  workspaceId: string;
  goals: GoalRecord[];
  allocationRule: AllocationRuleRecord;
  simulation: SimulationResult;
  onSimulateGoal: (goalId: string) => void;
}) {
  const reorderMutation = useReorderGoalsMutation(workspaceId);
  const allocationMutation = useUpdateAllocationMutation(workspaceId);
  const createGoalMutation = useCreateGoalMutation(workspaceId);
  const updateGoalMutation = useUpdateGoalMutation(workspaceId);
  const deleteGoalMutation = useDeleteGoalMutation(workspaceId);

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [weightsDraft, setWeightsDraft] = useState<Record<string, number>>(
    allocationRule.goalWeights
  );
  const [overflowDraft, setOverflowDraft] = useState<OverflowStrategy>(
    allocationRule.overflowStrategy
  );
  const [weightError, setWeightError] = useState<string | null>(null);

  useEffect(() => {
    setWeightsDraft(allocationRule.goalWeights);
    setOverflowDraft(allocationRule.overflowStrategy);
  }, [allocationRule.goalWeights, allocationRule.overflowStrategy]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalRecord | null>(null);

  // Goal form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalCategory>('custom');
  const [targetAmount, setTargetAmount] = useState('50000000');
  const [initialBalance, setInitialBalance] = useState('0');
  const [yieldPct, setYieldPct] = useState('5.0');
  const [targetDateOverride, setTargetDateOverride] = useState('');
  const [milestones, setMilestones] = useState<
    Array<{ id?: string; label: string; thresholdAmount: string }>
  >([]);

  const simById = new Map(simulation.goals.map((g) => [g.id, g]));

  const openCreateModal = () => {
    setEditingGoal(null);
    setTitle('');
    setCategory('custom');
    setTargetAmount('50000000');
    setInitialBalance('0');
    setYieldPct('5.0');
    setTargetDateOverride('');
    setMilestones([{ label: '50% Checkpoint', thresholdAmount: '25000000' }]);
    setModalOpen(true);
  };

  const openEditModal = (goal: GoalRecord) => {
    setEditingGoal(goal);
    setTitle(goal.title);
    setCategory(goal.category);
    setTargetAmount(String(goal.targetAmount));
    setInitialBalance(String(goal.initialBalance));
    setYieldPct(String(goal.expectedAnnualYieldBps / 100));
    setTargetDateOverride(goal.targetDateOverride ?? '');
    setMilestones(
      goal.milestones.map((m) => ({
        id: m.id,
        label: m.label,
        thresholdAmount: String(m.thresholdAmount),
      }))
    );
    setModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTarget = Math.max(100_000, Number(targetAmount) || 0);
    const parsedInitial = Math.max(0, Number(initialBalance) || 0);
    const parsedYieldBps = Math.min(5000, Math.max(0, Math.round((Number(yieldPct) || 0) * 100)));
    const parsedMilestones = milestones
      .filter((m) => m.label.trim() && Number(m.thresholdAmount) > 0)
      .map((m) => ({
        id: m.id,
        label: m.label.trim(),
        thresholdAmount: Number(m.thresholdAmount),
      }));

    if (editingGoal) {
      await updateGoalMutation.mutateAsync({
        goalId: editingGoal.id,
        patch: {
          title: title.trim(),
          category,
          targetAmount: parsedTarget,
          expectedAnnualYieldBps: parsedYieldBps,
          targetDateOverride: targetDateOverride || null,
          milestones: parsedMilestones,
        },
      });
    } else {
      await createGoalMutation.mutateAsync({
        title: title.trim(),
        category,
        targetAmount: parsedTarget,
        initialBalance: parsedInitial,
        expectedAnnualYieldBps: parsedYieldBps,
        targetDateOverride: targetDateOverride || null,
        milestones: parsedMilestones,
      });
    }
    setModalOpen(false);
  };

  const moveGoal = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= goals.length) return;
    const next = [...goals];
    const [removed] = next.splice(index, 1);
    if (!removed) return;
    next.splice(targetIdx, 0, removed);
    reorderMutation.mutate(next.map((g) => g.id));
  };

  const handleDropOnGoal = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const currentIds = goals.map((g) => g.id);
    const fromIdx = currentIds.indexOf(draggedId);
    const toIdx = currentIds.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...currentIds];
    const [moved] = next.splice(fromIdx, 1);
    if (!moved) return;
    next.splice(toIdx, 0, moved);
    setDraggedId(null);
    reorderMutation.mutate(next);
  };

  const buildDefaultWeights = (): Record<string, number> => {
    if (goals.length === 0) return {};
    const existingSum = goals.reduce((s, g) => s + (weightsDraft[g.id] ?? 0), 0);
    if (existingSum === 10_000) return weightsDraft;
    const even = Math.floor(10_000 / goals.length);
    const out: Record<string, number> = {};
    let running = 0;
    goals.forEach((g, idx) => {
      if (idx === goals.length - 1) {
        out[g.id] = 10_000 - running;
      } else {
        out[g.id] = even;
        running += even;
      }
    });
    return out;
  };

  const handleModeChange = (nextMode: AllocationMode) => {
    setWeightError(null);
    if (nextMode === 'percentage_split') {
      const balanced = buildDefaultWeights();
      setWeightsDraft(balanced);
      allocationMutation.mutate({
        mode: nextMode,
        overflowStrategy: overflowDraft,
        goalWeights: balanced,
      });
    } else {
      allocationMutation.mutate({
        mode: nextMode,
        overflowStrategy: overflowDraft,
        goalWeights: weightsDraft,
      });
    }
  };

  const activeWeightSum = goals.reduce((s, g) => s + (weightsDraft[g.id] ?? 0), 0);

  const handleAutoBalance = () => {
    if (goals.length === 0) return;
    const total = activeWeightSum;
    const next: Record<string, number> = {};
    if (total <= 0) {
      const even = Math.floor(10_000 / goals.length);
      let running = 0;
      goals.forEach((g, idx) => {
        next[g.id] = idx === goals.length - 1 ? 10_000 - running : even;
        running += even;
      });
    } else {
      let running = 0;
      goals.forEach((g, idx) => {
        if (idx === goals.length - 1) {
          next[g.id] = 10_000 - running;
        } else {
          const scaled = Math.round(((weightsDraft[g.id] ?? 0) / total) * 10_000);
          next[g.id] = scaled;
          running += scaled;
        }
      });
    }
    setWeightsDraft(next);
    setWeightError(null);
  };

  const handleSaveSplit = () => {
    if (goals.length > 0 && activeWeightSum !== 10_000) {
      setWeightError(`Weights must total 100% (currently ${(activeWeightSum / 100).toFixed(0)}%).`);
      return;
    }
    setWeightError(null);
    allocationMutation.mutate({
      mode: 'percentage_split',
      overflowStrategy: overflowDraft,
      goalWeights: weightsDraft,
    });
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Priority Matrix & Allocation Mode</CardTitle>
          <CardDescription>
            Drag or use arrows to rank priorities. Switch between sequential Waterfall and parallel Split.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            value={allocationRule.mode}
            onValueChange={(v) => handleModeChange(v as AllocationMode)}
          >
            <TabsList>
              <TabsTrigger value="waterfall">Waterfall (100% Cascade)</TabsTrigger>
              <TabsTrigger value="percentage_split">Percentage Split</TabsTrigger>
            </TabsList>
          </Tabs>

          <Button onClick={openCreateModal} size="sm">
            <Plus className="h-4 w-4" />
            Add Goal
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {allocationRule.mode === 'percentage_split' && goals.length > 0 && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <span className="font-semibold text-indigo-950">Split Weights: </span>
                <span
                  className={`font-bold tabular-nums ${
                    activeWeightSum === 10_000 ? 'text-[#059669]' : 'text-[#D97706]'
                  }`}
                >
                  {(activeWeightSum / 100).toFixed(0)}% / 100%
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Completed goal overflow strategy"
                  value={overflowDraft}
                  onChange={(e) => setOverflowDraft(e.target.value as OverflowStrategy)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
                >
                  <option value="proportional">Overflow: Redistribute Proportionally</option>
                  <option value="highest_priority">Overflow: Cascade to Top Priority</option>
                </select>
                <Button variant="outline" size="sm" onClick={handleAutoBalance}>
                  Auto-balance 100%
                </Button>
                <Button size="sm" onClick={handleSaveSplit} disabled={allocationMutation.isPending}>
                  Apply Split
                </Button>
              </div>
            </div>

            {weightError && <p className="text-xs font-medium text-[#E11D48]">{weightError}</p>}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {goals.map((g) => {
                const pct = Math.round((weightsDraft[g.id] ?? 0) / 100);
                return (
                  <div
                    key={g.id}
                    className="rounded-lg border border-slate-200 bg-white p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 truncate">{g.title}</span>
                      <span className="font-bold text-[#4F46E5] tabular-nums">{pct}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={pct}
                      aria-label={`Allocation percentage for ${g.title}`}
                      onChange={(e) => {
                        const nextPct = Number(e.target.value);
                        setWeightsDraft((prev) => ({
                          ...prev,
                          [g.id]: nextPct * 100,
                        }));
                      }}
                      className="w-full accent-[#4F46E5] cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="space-y-3">
          {goals.map((goal, idx) => {
            const sim = simById.get(goal.id);
            const pct = sim?.progressPct ?? 0;

            return (
              <div
                key={goal.id}
                draggable
                onDragStart={() => setDraggedId(goal.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOnGoal(goal.id)}
                className={`group flex flex-col gap-3 rounded-xl border p-4 transition-all sm:flex-row sm:items-center sm:justify-between ${
                  draggedId === goal.id
                    ? 'border-[#0F766E] bg-emerald-50/40 opacity-75'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="flex items-center gap-1 pt-0.5 text-slate-400">
                    <GripVertical className="h-4 w-4 cursor-grab" />
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                      {goal.priorityRank}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-heading text-sm sm:text-base font-semibold text-slate-900">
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

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 tabular-nums">
                      <span>
                        Saved: <strong className="text-slate-800">{formatIDR(goal.currentBalance)}</strong>
                      </span>
                      <span>
                        Target:{' '}
                        <strong className="text-slate-800">
                          {formatIDR(sim?.effectiveTarget ?? goal.targetAmount)}
                        </strong>
                      </span>
                      {sim && (
                        <span className="font-medium text-[#0F766E]">
                          {sim.completedDateIso
                            ? `Achieved: ${formatDisplayDate(sim.completedDateIso)} (${formatCountdown(
                                sim.completedDateIso,
                                simulation.startDateIso
                              )})`
                            : 'Paused / > 50 yrs'}
                        </span>
                      )}
                    </div>

                    <Progress value={pct} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-center">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Move ${goal.title} up`}
                    disabled={idx === 0 || reorderMutation.isPending}
                    onClick={() => moveGoal(idx, -1)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Move ${goal.title} down`}
                    disabled={idx === goals.length - 1 || reorderMutation.isPending}
                    onClick={() => moveGoal(idx, 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onSimulateGoal(goal.id)}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#0F766E]" />
                    Simulate
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${goal.title}`}
                    onClick={() => openEditModal(goal)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${goal.title}`}
                    onClick={() => {
                      if (window.confirm(`Remove goal "${goal.title}"?`)) {
                        deleteGoalMutation.mutate(goal.id);
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingGoal ? 'Edit Financial Goal' : 'Add Financial Goal'}</DialogTitle>
            <DialogDescription>
              Set target amount, optional RDPU/investment yield, and intermediate milestone checkpoints.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveGoal} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="goal-title">Goal Name</Label>
              <Input
                id="goal-title"
                required
                placeholder="e.g. Wedding Fund"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="goal-cat">Category</Label>
                <select
                  id="goal-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as GoalCategory)}
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm capitalize"
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="goal-yield">Expected Annual Yield (%)</Label>
                <Input
                  id="goal-yield"
                  type="number"
                  step="0.25"
                  min="0"
                  max="50"
                  value={yieldPct}
                  onChange={(e) => setYieldPct(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="goal-target">Target Amount (IDR)</Label>
                <Input
                  id="goal-target"
                  type="number"
                  min="100000"
                  step="100000"
                  required
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                />
              </div>
              {!editingGoal && (
                <div className="space-y-1.5">
                  <Label htmlFor="goal-init">Current Balance (IDR)</Label>
                  <Input
                    id="goal-init"
                    type="number"
                    min="0"
                    step="100000"
                    value={initialBalance}
                    onChange={(e) => setInitialBalance(e.target.value)}
                  />
                </div>
              )}
              {editingGoal && (
                <div className="space-y-1.5">
                  <Label htmlFor="goal-deadline">Desired Deadline (Optional)</Label>
                  <Input
                    id="goal-deadline"
                    type="date"
                    value={targetDateOverride}
                    onChange={(e) => setTargetDateOverride(e.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Sub-Milestones (Checkpoints)</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setMilestones((prev) => [
                      ...prev,
                      { label: '', thresholdAmount: String(Math.round(Number(targetAmount) / 2)) },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Add Checkpoint
                </Button>
              </div>

              {milestones.map((ms, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    placeholder="e.g. Venue DP (25%)"
                    value={ms.label}
                    onChange={(e) =>
                      setMilestones((prev) =>
                        prev.map((item, idx) => (idx === i ? { ...item, label: e.target.value } : item))
                      )
                    }
                  />
                  <Input
                    type="number"
                    placeholder="IDR amount"
                    className="w-36"
                    value={ms.thresholdAmount}
                    onChange={(e) =>
                      setMilestones((prev) =>
                        prev.map((item, idx) =>
                          idx === i ? { ...item, thresholdAmount: e.target.value } : item
                        )
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove checkpoint"
                    onClick={() => setMilestones((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    <Trash2 className="h-4 w-4 text-slate-400" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createGoalMutation.isPending || updateGoalMutation.isPending}
              >
                {editingGoal ? 'Save Changes' : 'Create Goal'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
