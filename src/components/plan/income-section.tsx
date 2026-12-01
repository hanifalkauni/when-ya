'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2, TrendingUp, Check, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { formatIDR } from '@/lib/finance/format';
import type { LocalIncome } from '@/lib/finance/local-plan';
import { useLocalPlanStore } from '@/stores/local-plan-store';

export function IncomeSection({
  planId,
  incomes,
  totalIncome,
}: {
  planId: string;
  incomes: LocalIncome[];
  totalIncome: number;
}) {
  const addIncome = useLocalPlanStore((s) => s.addIncome);
  const updateIncome = useLocalPlanStore((s) => s.updateIncome);
  const removeIncome = useLocalPlanStore((s) => s.removeIncome);

  const [source, setSource] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSource, setEditSource] = useState('');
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
      amount: Math.round(amount),
    });
    setSource('');
    setAmountStr('');
    setError(null);
  };

  const startEdit = (item: LocalIncome) => {
    setEditingId(item.id);
    setEditSource(item.source);
    setEditAmountStr(String(item.amount));
  };

  const saveEdit = (incomeId: string) => {
    const trimmed = editSource.trim();
    const amount = Number(editAmountStr);
    if (!trimmed || !Number.isFinite(amount) || amount <= 0) return;
    updateIncome(planId, incomeId, {
      source: trimmed,
      amount: Math.round(amount),
    });
    setEditingId(null);
  };

  const sourceInputId = `inc-source-${planId}`;
  const amountInputId = `inc-amount-${planId}`;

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
                Bisa tambah lebih dari 1 sumber pemasukan bulanan
              </CardDescription>
            </div>
          </div>
          <Badge variant="emerald" className="tabular-nums font-semibold">
            Total: {formatIDR(totalIncome)}/bln
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <form onSubmit={handleAdd} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-6 space-y-1">
              <Label htmlFor={sourceInputId}>Sumber Income</Label>
              <Input
                id={sourceInputId}
                placeholder="Contoh: Gaji Utama, Freelance"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="h-9 bg-white text-xs sm:text-sm"
              />
            </div>
            <div className="sm:col-span-4 space-y-1">
              <Label htmlFor={amountInputId}>Nominal / Bulan (Rp)</Label>
              <Input
                id={amountInputId}
                type="number"
                min={0}
                step={50000}
                placeholder="10000000"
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
          {error ? <p className="text-xs text-[#BE123C]">{error}</p> : null}
        </form>

        {incomes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
            Belum ada sumber income di plan ini. Tambahkan pemasukan bulanan di atas.
          </div>
        ) : (
          <div className="space-y-2">
            {incomes.map((inc) => {
              const isEditing = editingId === inc.id;
              const share =
                totalIncome > 0 ? Math.round((inc.amount / totalIncome) * 1000) / 10 : 0;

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
                        className="h-8 flex-1 min-w-[140px] text-xs"
                        aria-label="Edit sumber income"
                      />
                      <Input
                        type="number"
                        min={0}
                        step={50000}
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
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {inc.source}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {share.toFixed(1)}% dari total income plan
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-[#0F766E] tabular-nums">
                          {formatIDR(inc.amount)}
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
