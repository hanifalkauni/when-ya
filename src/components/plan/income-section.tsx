'use client';

import { useState } from 'react';
import {
  Check,
  Copy,
  Gift,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { formatIDR } from '@/lib/finance/format';
import type {
  CopyListMode,
  IncomeFrequency,
  IncomeWithMonthly,
  LocalPlanSummary,
} from '@/lib/finance/local-plan';
import { useLocalPlanStore } from '@/stores/local-plan-store';
import { CopyFromPlanPanel } from './copy-from-plan-panel';

export function IncomeSection({
  planId,
  summary,
}: {
  planId: string;
  summary: LocalPlanSummary;
}) {
  const plans = useLocalPlanStore((s) => s.plans);
  const addIncome = useLocalPlanStore((s) => s.addIncome);
  const updateIncome = useLocalPlanStore((s) => s.updateIncome);
  const removeIncome = useLocalPlanStore((s) => s.removeIncome);
  const copyIncomesFromPlan = useLocalPlanStore((s) => s.copyIncomesFromPlan);

  const [showCopyPanel, setShowCopyPanel] = useState(false);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);

  const [source, setSource] = useState('');
  const [frequency, setFrequency] = useState<IncomeFrequency>('monthly');
  const [amountStr, setAmountStr] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSource, setEditSource] = useState('');
  const [editFreq, setEditFreq] = useState<IncomeFrequency>('monthly');
  const [editAmountStr, setEditAmountStr] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = source.trim();
    const amount = Number(amountStr);
    if (!trimmed) {
      setError('Nama sumber income wajib diisi.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Nominal income harus lebih besar dari 0.');
      return;
    }
    addIncome(planId, {
      source: trimmed,
      frequency,
      amount: Math.round(amount),
    });
    setSource('');
    setAmountStr('');
    setError(null);
  };

  const startEdit = (item: IncomeWithMonthly) => {
    setEditingId(item.id);
    setEditSource(item.source);
    setEditFreq(item.frequency);
    setEditAmountStr(String(item.amount));
  };

  const saveEdit = (incomeId: string) => {
    const trimmed = editSource.trim();
    const amount = Number(editAmountStr);
    if (!trimmed || !Number.isFinite(amount) || amount <= 0) return;
    updateIncome(planId, incomeId, {
      source: trimmed,
      frequency: editFreq,
      amount: Math.round(amount),
    });
    setEditingId(null);
  };

  const parsedAmount = Number(amountStr);
  const annualPreview =
    frequency === 'annual' && Number.isFinite(parsedAmount) && parsedAmount > 0
      ? `≈ ${formatIDR(Math.round(parsedAmount / 12))}/bln (dibagi 12 bulan untuk cashflow)`
      : null;

  const sourceInputId = `inc-source-${planId}`;
  const freqSelectId = `inc-freq-${planId}`;
  const amountInputId = `inc-amount-${planId}`;

  const copyOptions = plans
    .filter((p) => p.id !== planId)
    .map((p) => ({
      id: p.id,
      name: p.name,
      count: p.incomes.length,
    }));

  const handleCopyFromPlan = (
    sourcePlanId: string,
    sourcePlanName: string,
    mode: CopyListMode
  ) => {
    const count = copyIncomesFromPlan(planId, sourcePlanId, mode);
    if (count > 0) {
      setShowCopyPanel(false);
      setCopyMessage(`${count} income disalin dari ${sourcePlanName}`);
      setTimeout(() => setCopyMessage(null), 2500);
    }
  };

  return (
    <Card className="h-full border-slate-200/90">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-[#0F766E]">
              <TrendingUp className="h-4 w-4" />
            </span>
            <div>
              <CardTitle className="text-base">Income</CardTitle>
              <CardDescription className="text-xs">
                Bisa tambah pemasukan bulanan maupun tahunan (THR / Bonus)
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
            <Badge variant="emerald" className="tabular-nums font-semibold">
              {summary.totalAnnualIncome > 0 ? 'Rata-rata: ' : 'Total: '}
              {formatIDR(summary.totalIncome)}/bln
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {summary.totalAnnualIncome > 0 ? (
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
            <div>
              <p className="text-slate-500">Rutin / Bulan</p>
              <p className="font-semibold text-[#0F766E] tabular-nums">
                {formatIDR(summary.totalMonthlyIncome)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Tahunan (THR / Bonus)</p>
              <p className="font-semibold text-[#B45309] tabular-nums">
                {formatIDR(summary.totalAnnualIncome)}/thn
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                ≈ +{formatIDR(summary.totalAnnualIncomeMonthlyEquivalent)}/bln
              </p>
            </div>
          </div>
        ) : null}

        {showCopyPanel ? (
          <CopyFromPlanPanel
            planId={planId}
            kindLabel="Income"
            options={copyOptions}
            currentCount={summary.incomesWithMonthly.length}
            onCopy={handleCopyFromPlan}
            onClose={() => setShowCopyPanel(false)}
          />
        ) : null}

        {copyMessage ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-[#0F766E]">
            {copyMessage}
          </div>
        ) : null}

        <form onSubmit={handleAdd} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
          <div className="space-y-1">
            <Label htmlFor={freqSelectId}>Tipe Frekuensi Income</Label>
            <select
              id={freqSelectId}
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as IncomeFrequency)}
              className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              <option value="monthly">Monthly (Rutin Tiap Bulan)</option>
              <option value="annual">Tahunan (Setahun Sekali — THR / Bonus)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-5 space-y-1">
              <Label htmlFor={sourceInputId}>Sumber Income</Label>
              <Input
                id={sourceInputId}
                placeholder={
                  frequency === 'annual'
                    ? 'Contoh: THR, Bonus Tahunan'
                    : 'Contoh: Gaji Utama, Freelance'
                }
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="h-9 bg-white text-xs sm:text-sm"
              />
            </div>
            <div className="sm:col-span-5 space-y-1">
              <Label htmlFor={amountInputId}>
                {frequency === 'annual' ? 'Nominal / Tahun (Rp)' : 'Nominal / Bulan (Rp)'}
              </Label>
              <Input
                id={amountInputId}
                type="number"
                min={0}
                step="1"
                placeholder={frequency === 'annual' ? '15000000' : '10000000'}
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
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

          {annualPreview ? (
            <p className="text-[11px] font-medium text-[#B45309] tabular-nums">
              {annualPreview}
            </p>
          ) : null}

          {error ? <p className="text-xs text-[#BE123C]">{error}</p> : null}
        </form>

        {summary.incomesWithMonthly.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
            Belum ada sumber income di plan ini. Tambahkan pemasukan bulanan atau tahunan di atas.
          </div>
        ) : (
          <div className="space-y-2">
            {summary.incomesWithMonthly.map((inc) => {
              const isEditing = editingId === inc.id;

              return (
                <div
                  key={inc.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5"
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <Input
                        value={editSource}
                        onChange={(e) => setEditSource(e.target.value)}
                        className="h-8 flex-1 min-w-[130px] text-xs"
                        aria-label="Edit sumber income"
                      />
                      <select
                        value={editFreq}
                        onChange={(e) => setEditFreq(e.target.value as IncomeFrequency)}
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                        aria-label="Edit frekuensi income"
                      >
                        <option value="monthly">Monthly</option>
                        <option value="annual">Tahunan</option>
                      </select>
                      <Input
                        type="number"
                        min={0}
                        step="1"
                        value={editAmountStr}
                        onChange={(e) => setEditAmountStr(e.target.value)}
                        className="h-8 w-32 tabular-nums text-xs"
                        aria-label="Edit nominal income"
                      />
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-[#0F766E]"
                          onClick={() => saveEdit(inc.id)}
                          aria-label="Simpan perubahan income"
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-slate-500"
                          onClick={() => setEditingId(null)}
                          aria-label="Batal edit income"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-slate-900">
                            {inc.source}
                          </span>
                          <Badge
                            variant={inc.frequency === 'annual' ? 'amber' : 'indigo'}
                            className="px-2 py-0.5 text-[11px]"
                          >
                            {inc.frequency === 'annual' ? (
                              <>
                                <Gift className="h-3 w-3" />
                                Tahunan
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
                          {inc.frequency === 'annual'
                            ? `≈ ${formatIDR(inc.monthlyEquivalent)}/bln • ${inc.sharePercent.toFixed(1)}% dari rata-rata income`
                            : `${inc.sharePercent.toFixed(1)}% dari total income plan`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-[#0F766E] tabular-nums">
                          {formatIDR(inc.amount)}
                          <span className="text-xs font-normal text-slate-500">
                            {inc.frequency === 'annual' ? '/thn' : '/bln'}
                          </span>
                        </span>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-slate-400 hover:text-slate-700"
                          onClick={() => startEdit(inc)}
                          aria-label={`Edit ${inc.source}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-slate-400 hover:text-[#E11D48]"
                          onClick={() => removeIncome(planId, inc.id)}
                          aria-label={`Hapus ${inc.source}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </>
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
