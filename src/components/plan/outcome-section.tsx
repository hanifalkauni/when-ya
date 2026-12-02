'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Copy,
  Pencil,
  Plus,
  Repeat,
  Target,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Switch } from '@/components/ui/primitives';
import { formatIDR } from '@/lib/finance/format';
import {
  resolveOutcomeAmount,
  type CopyListMode,
  type LocalGoal,
  type LocalPlanSummary,
  type OutcomeFrequency,
  type OutcomeValueMode,
  type OutcomeWithPercent,
} from '@/lib/finance/local-plan';
import { useLocalPlanStore } from '@/stores/local-plan-store';
import { CopyFromPlanPanel } from './copy-from-plan-panel';

export function OutcomeSection({
  planId,
  summary,
  goals,
  preselectedGoalId,
  onClearPreselectedGoal,
}: {
  planId: string;
  summary: LocalPlanSummary;
  goals: LocalGoal[];
  preselectedGoalId: string | null;
  onClearPreselectedGoal: () => void;
}) {
  const plans = useLocalPlanStore((s) => s.plans);
  const addOutcome = useLocalPlanStore((s) => s.addOutcome);
  const updateOutcome = useLocalPlanStore((s) => s.updateOutcome);
  const removeOutcome = useLocalPlanStore((s) => s.removeOutcome);
  const toggleOutcomeEnabled = useLocalPlanStore((s) => s.toggleOutcomeEnabled);
  const copyOutcomesFromPlan = useLocalPlanStore((s) => s.copyOutcomesFromPlan);

  const [showCopyPanel, setShowCopyPanel] = useState(false);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);

  const [type, setType] = useState<'expense' | 'goal'>('expense');
  const [frequency, setFrequency] = useState<OutcomeFrequency>('monthly');
  const [valueMode, setValueMode] = useState<OutcomeValueMode>('nominal');
  const [goalId, setGoalId] = useState<string>(goals[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [valueStr, setValueStr] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editValueMode, setEditValueMode] = useState<OutcomeValueMode>('nominal');
  const [editValueStr, setEditValueStr] = useState('');
  const [editFreq, setEditFreq] = useState<OutcomeFrequency>('monthly');

  useEffect(() => {
    if (!preselectedGoalId) return;
    const matched = goals.find((g) => g.id === preselectedGoalId);
    if (!matched) return;
    setType('goal');
    setGoalId(matched.id);
    setFrequency('monthly');
    setTitle(`Alokasi ${matched.title}`);
    setError(null);
  }, [preselectedGoalId, goals]);

  useEffect(() => {
    if (type === 'goal' && (!goalId || !goals.some((g) => g.id === goalId))) {
      setGoalId(goals[0]?.id ?? '');
    }
  }, [type, goalId, goals]);

  const handleValueModeChange = (nextMode: OutcomeValueMode) => {
    if (nextMode === valueMode) return;
    const currentNum = Number(valueStr);
    if (Number.isFinite(currentNum) && currentNum > 0 && summary.totalIncome > 0) {
      if (nextMode === 'percent') {
        const pct = Math.round((currentNum / summary.totalIncome) * 1000) / 10;
        setValueStr(String(pct));
      } else {
        const nom = Math.round((summary.totalIncome * currentNum) / 100);
        setValueStr(String(nom));
      }
    }
    setValueMode(nextMode);
    setError(null);
  };

  const handleEditValueModeChange = (nextMode: OutcomeValueMode) => {
    if (nextMode === editValueMode) return;
    const currentNum = Number(editValueStr);
    if (Number.isFinite(currentNum) && currentNum > 0 && summary.totalIncome > 0) {
      if (nextMode === 'percent') {
        const pct = Math.round((currentNum / summary.totalIncome) * 1000) / 10;
        setEditValueStr(String(pct));
      } else {
        const nom = Math.round((summary.totalIncome * currentNum) / 100);
        setEditValueStr(String(nom));
      }
    }
    setEditValueMode(nextMode);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(valueStr);
    if (valueMode === 'percent') {
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1000) {
        setError('Persentase outcome harus lebih besar dari 0% (maksimal 1000%).');
        return;
      }
    } else if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Nominal outcome harus lebih besar dari 0.');
      return;
    }

    const normalizedPercent =
      valueMode === 'percent' ? Math.round(parsed * 100) / 100 : undefined;
    const resolvedAmount =
      valueMode === 'percent'
        ? resolveOutcomeAmount(
            {
              id: '',
              title: '',
              type,
              valueMode: 'percent',
              percent: normalizedPercent,
              amount: 0,
            },
            summary.totalIncome
          )
        : Math.round(parsed);

    if (type === 'goal') {
      const selectedGoal = goals.find((g) => g.id === goalId);
      if (!selectedGoal) {
        setError('Buat Target Financial Goal terlebih dahulu sebelum mengalokasikannya.');
        return;
      }
      const resolvedTitle = title.trim() || `Alokasi ${selectedGoal.title}`;
      addOutcome(planId, {
        title: resolvedTitle,
        type: 'goal',
        frequency,
        valueMode,
        percent: normalizedPercent,
        goalId: selectedGoal.id,
        amount: resolvedAmount,
      });
      if (preselectedGoalId) onClearPreselectedGoal();
    } else {
      const trimmed = title.trim();
      if (!trimmed) {
        setError('Nama pengeluaran wajib diisi.');
        return;
      }
      addOutcome(planId, {
        title: trimmed,
        type: 'expense',
        frequency,
        valueMode,
        percent: normalizedPercent,
        amount: resolvedAmount,
      });
    }

    setTitle('');
    setValueStr('');
    setError(null);
  };

  const startEdit = (item: OutcomeWithPercent) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditFreq(item.frequency);
    setEditValueMode(item.valueMode);
    setEditValueStr(
      item.valueMode === 'percent'
        ? String(item.percent ?? item.percentOfIncome)
        : String(item.amount)
    );
  };

  const saveEdit = (outcomeId: string) => {
    const trimmed = editTitle.trim();
    const parsed = Number(editValueStr);
    if (!trimmed || !Number.isFinite(parsed) || parsed <= 0) return;
    if (editValueMode === 'percent' && parsed > 1000) return;

    const normalizedPercent =
      editValueMode === 'percent' ? Math.round(parsed * 100) / 100 : undefined;
    const resolvedAmount =
      editValueMode === 'percent'
        ? resolveOutcomeAmount(
            {
              id: outcomeId,
              title: trimmed,
              type: 'expense',
              valueMode: 'percent',
              percent: normalizedPercent,
              amount: 0,
            },
            summary.totalIncome
          )
        : Math.round(parsed);

    updateOutcome(planId, outcomeId, {
      title: trimmed,
      frequency: editFreq,
      valueMode: editValueMode,
      percent: normalizedPercent,
      amount: resolvedAmount,
    });
    setEditingId(null);
  };

  const parsedInput = Number(valueStr);
  const previewText = (() => {
    if (!Number.isFinite(parsedInput) || parsedInput <= 0) return null;
    if (valueMode === 'percent') {
      if (summary.totalIncome <= 0) {
        return 'Isi Income dulu agar nominal Rp terhitung (persentase tetap disimpan)';
      }
      const resolved = Math.round((summary.totalIncome * parsedInput) / 100);
      return `= ${formatIDR(resolved)} (otomatis mengikuti income plan)`;
    }
    if (summary.totalIncome > 0) {
      const pct = Math.round((parsedInput / summary.totalIncome) * 1000) / 10;
      return `≈ ${pct.toFixed(1)}% dari income plan`;
    }
    return null;
  })();

  const typeSelectId = `out-type-${planId}`;
  const freqSelectId = `out-freq-${planId}`;
  const goalSelectId = `out-goal-${planId}`;
  const titleInputId = `out-title-${planId}`;
  const amountInputId = `out-amount-${planId}`;

  const copyOptions = plans
    .filter((p) => p.id !== planId)
    .map((p) => ({
      id: p.id,
      name: p.name,
      count: p.outcomes.length,
    }));

  const handleCopyFromPlan = (
    sourcePlanId: string,
    sourcePlanName: string,
    mode: CopyListMode
  ) => {
    const count = copyOutcomesFromPlan(planId, sourcePlanId, mode);
    if (count > 0) {
      setShowCopyPanel(false);
      setCopyMessage(`${count} outcome disalin dari ${sourcePlanName}`);
      setTimeout(() => setCopyMessage(null), 2500);
    }
  };

  return (
    <Card className="h-full border-slate-200/90">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-[#D97706]">
              <Wallet className="h-4 w-4" />
            </span>
            <div>
              <CardTitle className="text-base">Outcome & Alokasi Goal</CardTitle>
              <CardDescription className="text-xs">
                Masukkan pengeluaran & target goal (Monthly / One-Time)
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {copyOptions.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowCopyPanel((v) => !v)}
                className="h-7 px-2.5 text-xs"
              >
                <Copy className="h-3 w-3" />
                Salin dari Plan
              </Button>
            ) : null}
            {summary.inactiveOutcomeCount > 0 ? (
              <Badge variant="slate" className="tabular-nums">
                {summary.inactiveOutcomeCount} nonaktif
              </Badge>
            ) : null}
            <Badge
              variant={summary.isOverBudget ? 'rose' : 'indigo'}
              className="tabular-nums font-semibold"
            >
              Total: {formatIDR(summary.totalOutcome)} ({summary.outcomePercentOfIncome.toFixed(1)}%)
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {showCopyPanel ? (
          <CopyFromPlanPanel
            planId={planId}
            kindLabel="Outcome"
            options={copyOptions}
            currentCount={summary.outcomesWithPercent.length}
            onCopy={handleCopyFromPlan}
            onClose={() => setShowCopyPanel(false)}
          />
        ) : null}

        {copyMessage ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-[#0F766E]">
            {copyMessage}
          </div>
        ) : null}

        {/* Breakdown strip */}
        <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
          <div>
            <p className="text-slate-500">Expense Bulanan</p>
            <p className="font-semibold text-slate-900 tabular-nums">
              {formatIDR(summary.totalMonthlyExpenseOutcome)}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              {summary.monthlyExpensePercentOfIncome.toFixed(1)}% income
            </p>
          </div>
          <div>
            <p className="text-slate-500">Alokasi Goal</p>
            <p className="font-semibold text-[#0F766E] tabular-nums">
              {formatIDR(summary.totalGoalOutcome)}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              {summary.goalPercentOfIncome.toFixed(1)}% income
            </p>
          </div>
          <div>
            <p className="text-slate-500">One-Time</p>
            <p className="font-semibold text-[#D97706] tabular-nums">
              {formatIDR(summary.totalOneTimeOutcome)}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              {summary.oneTimePercentOfIncome.toFixed(1)}% income
            </p>
          </div>
        </div>

        {summary.isOverBudget ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-[#BE123C]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Total outcome melebihi total income sebesar{' '}
              <strong className="tabular-nums">
                {formatIDR(Math.abs(summary.remainingCashflow))}
              </strong>
              . Kurangi pengeluaran atau tambah income di plan ini.
            </span>
          </div>
        ) : null}

        {/* Add outcome form */}
        <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
          {preselectedGoalId ? (
            <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs text-[#0F766E] border border-emerald-200">
              <span>Mode cepat aktif: masukkan budget untuk goal terpilih</span>
              <button
                type="button"
                onClick={onClearPreselectedGoal}
                className="font-medium underline cursor-pointer"
              >
                Batal
              </button>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={typeSelectId}>Kategori Outcome</Label>
              <select
                id={typeSelectId}
                value={type}
                onChange={(e) => setType(e.target.value as 'expense' | 'goal')}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              >
                <option value="expense">Pengeluaran / Tagihan</option>
                <option value="goal">Alokasi Target Goal</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor={freqSelectId}>Tipe Frekuensi</Label>
              <select
                id={freqSelectId}
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as OutcomeFrequency)}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              >
                <option value="monthly">Monthly (Rutin Tiap Bulan)</option>
                <option value="one_time">One-Time (Sekali Saja, mis. CC / Paylater)</option>
              </select>
            </div>
          </div>

          {type === 'goal' ? (
            <div className="space-y-1">
              <Label htmlFor={goalSelectId}>Pilih Target Financial Goal</Label>
              <select
                id={goalSelectId}
                value={goalId}
                onChange={(e) => {
                  setGoalId(e.target.value);
                  const found = goals.find((g) => g.id === e.target.value);
                  if (found && (!title.trim() || title.startsWith('Alokasi '))) {
                    setTitle(`Alokasi ${found.title}`);
                  }
                }}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              >
                {goals.length === 0 ? (
                  <option value="">Belum ada target goal</option>
                ) : (
                  goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} (Target: {formatIDR(g.targetAmount)})
                    </option>
                  ))
                )}
              </select>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-5 space-y-1">
              <Label htmlFor={titleInputId}>
                {type === 'goal' ? 'Label Alokasi Goal' : 'Nama Pengeluaran'}
              </Label>
              <Input
                id={titleInputId}
                placeholder={
                  type === 'goal'
                    ? 'Contoh: Nabung Dana Darurat'
                    : frequency === 'one_time'
                      ? 'Contoh: Cicilan CC / Paylater'
                      : 'Contoh: Biaya Hidup & Makan'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-9 bg-white text-xs sm:text-sm"
              />
            </div>

            <div className="sm:col-span-5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={amountInputId}>
                  {valueMode === 'percent' ? 'Persentase (%)' : 'Nominal (Rp)'}
                </Label>
                <div
                  role="group"
                  aria-label="Mode input nilai outcome"
                  className="inline-flex rounded-md bg-slate-200/80 p-0.5 text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() => handleValueModeChange('nominal')}
                    className={`rounded px-1.5 py-0.5 transition-colors cursor-pointer ${
                      valueMode === 'nominal'
                        ? 'bg-white font-semibold text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Rp
                  </button>
                  <button
                    type="button"
                    onClick={() => handleValueModeChange('percent')}
                    className={`rounded px-1.5 py-0.5 transition-colors cursor-pointer ${
                      valueMode === 'percent'
                        ? 'bg-white font-semibold text-[#0F766E] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    %
                  </button>
                </div>
              </div>
              <Input
                id={amountInputId}
                type="number"
                min={0}
                max={valueMode === 'percent' ? 1000 : undefined}
                step={valueMode === 'percent' ? 'any' : '1'}
                placeholder={valueMode === 'percent' ? '20' : '2000000'}
                value={valueStr}
                onChange={(e) => setValueStr(e.target.value)}
                className="h-9 bg-white tabular-nums text-xs sm:text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <Button type="submit" size="sm" className="h-9 w-full">
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </div>
          </div>

          {previewText ? (
            <p className="text-[11px] font-medium text-[#0F766E] tabular-nums">
              {previewText}
            </p>
          ) : null}

          {error ? <p className="text-xs text-[#BE123C]">{error}</p> : null}
        </form>

        {/* Outcome items list */}
        {summary.outcomesWithPercent.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
            Belum ada outcome di plan ini. Tambahkan pengeluaran atau alokasikan target goal di atas.
          </div>
        ) : (
          <div className="space-y-2">
            {summary.outcomesWithPercent.map((item) => {
              const isEditing = editingId === item.id;

              return (
                <div
                  key={item.id}
                  className={`rounded-xl border px-3 py-2.5 transition-colors ${
                    item.enabled
                      ? 'border-slate-200 bg-white'
                      : 'border-slate-200/80 bg-slate-50/80 opacity-75'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="h-8 flex-1 min-w-[130px] text-xs"
                        aria-label="Edit nama outcome"
                      />
                      <select
                        value={editFreq}
                        onChange={(e) => setEditFreq(e.target.value as OutcomeFrequency)}
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                        aria-label="Edit frekuensi outcome"
                      >
                        <option value="monthly">Monthly</option>
                        <option value="one_time">One-Time</option>
                      </select>
                      <div
                        role="group"
                        aria-label="Edit mode nilai outcome"
                        className="inline-flex h-8 items-center rounded-lg bg-slate-100 p-0.5 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => handleEditValueModeChange('nominal')}
                          className={`rounded-md px-2 py-1 transition-colors cursor-pointer ${
                            editValueMode === 'nominal'
                              ? 'bg-white font-semibold text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Rp
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditValueModeChange('percent')}
                          className={`rounded-md px-2 py-1 transition-colors cursor-pointer ${
                            editValueMode === 'percent'
                              ? 'bg-white font-semibold text-[#0F766E] shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          %
                        </button>
                      </div>
                      <Input
                        type="number"
                        min={0}
                        max={editValueMode === 'percent' ? 1000 : undefined}
                        step={editValueMode === 'percent' ? 'any' : '1'}
                        value={editValueStr}
                        onChange={(e) => setEditValueStr(e.target.value)}
                        className="h-8 w-28 tabular-nums text-xs"
                        aria-label={
                          editValueMode === 'percent'
                            ? 'Edit persentase outcome'
                            : 'Edit nominal outcome'
                        }
                      />
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-[#0F766E]"
                          onClick={() => saveEdit(item.id)}
                          aria-label="Simpan outcome"
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-slate-500"
                          onClick={() => setEditingId(null)}
                          aria-label="Batal edit outcome"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <Switch
                          checked={item.enabled}
                          onCheckedChange={() => toggleOutcomeEnabled(planId, item.id)}
                          aria-label={
                            item.enabled
                              ? `Nonaktifkan ${item.title}`
                              : `Aktifkan ${item.title}`
                          }
                          className="mt-0.5 shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`truncate text-sm font-medium ${
                                item.enabled
                                  ? 'text-slate-900'
                                  : 'line-through text-slate-400'
                              }`}
                            >
                              {item.title}
                            </span>
                            {!item.enabled ? (
                              <Badge variant="slate" className="px-2 py-0.5 text-[11px]">
                                Nonaktif
                              </Badge>
                            ) : null}
                            {item.type === 'goal' ? (
                              <Badge variant="emerald" className="px-2 py-0.5 text-[11px]">
                                <Target className="h-3 w-3" />
                                {item.goalTitle ?? 'Goal'}
                              </Badge>
                            ) : (
                              <Badge variant="slate" className="px-2 py-0.5 text-[11px]">
                                Expense
                              </Badge>
                            )}
                            <Badge
                              variant={item.frequency === 'one_time' ? 'amber' : 'indigo'}
                              className="px-2 py-0.5 text-[11px]"
                            >
                              {item.frequency === 'one_time' ? (
                                <>
                                  <CalendarClock className="h-3 w-3" />
                                  One-Time
                                </>
                              ) : (
                                <>
                                  <Repeat className="h-3 w-3" />
                                  Monthly
                                </>
                              )}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {!item.enabled ? (
                              'Tidak dihitung dalam expense/cashflow'
                            ) : item.valueMode === 'percent' ? (
                              <>
                                <span className="font-medium text-[#0F766E]">
                                  {item.percent ?? item.percentOfIncome}% dari income (otomatis)
                                </span>
                                {summary.totalIncome <= 0 ? ' — isi Income dulu' : ''}
                              </>
                            ) : (
                              `${item.percentOfIncome.toFixed(1)}% dari income plan`
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-sm font-semibold tabular-nums ${
                            item.enabled
                              ? 'text-slate-900'
                              : 'line-through text-slate-400'
                          }`}
                        >
                          {formatIDR(item.amount)}
                        </span>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-slate-400 hover:text-slate-700"
                          onClick={() => startEdit(item)}
                          aria-label={`Edit ${item.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-slate-400 hover:text-[#E11D48]"
                          onClick={() => removeOutcome(planId, item.id)}
                          aria-label={`Hapus ${item.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
