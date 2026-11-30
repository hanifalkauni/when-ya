'use client';

import { Plus, Trash2, Wallet } from 'lucide-react';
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
import { formatIDR } from '@/lib/finance';
import { useLocalPlanStore } from '@/stores/local-plan-store';

export function IncomeSection({ totalIncome }: { totalIncome: number }) {
  const { incomes, addIncome, updateIncome, removeIncome } = useLocalPlanStore();

  const [source, setSource] = useState('');
  const [amount, setAmount] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const safeSource = source.trim();
    const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
    if (!safeSource || safeAmount <= 0) return;

    addIncome({ source: safeSource, amount: safeAmount });
    setSource('');
    setAmount('');
  };

  return (
    <Card className="flex flex-col justify-between">
      <div>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-[#059669]" />
              2. Income Bulanan
            </CardTitle>
            <CardDescription>
              Catat pemasukan dari lebih dari 1 sumber (gaji, freelance, bonus rutin).
            </CardDescription>
          </div>
          <Badge variant="emerald" className="tabular-nums shrink-0">
            {incomes.length} Sumber
          </Badge>
        </CardHeader>

        <CardContent className="space-y-4">
          <form onSubmit={handleAdd} className="grid gap-2 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <Label htmlFor="local-inc-source" className="sr-only">
                Sumber Income
              </Label>
              <Input
                id="local-inc-source"
                required
                placeholder="Sumber (cth. Gaji Utama)"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            </div>
            <div className="sm:col-span-4">
              <Label htmlFor="local-inc-amount" className="sr-only">
                Nominal Income (IDR)
              </Label>
              <Input
                id="local-inc-amount"
                type="number"
                min="1000"
                step="100000"
                required
                placeholder="Nominal (IDR)"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" className="w-full">
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </div>
          </form>

          {incomes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
              Belum ada sumber pemasukan. Tambahkan sumber income di atas.
            </p>
          ) : (
            <div className="space-y-2">
              {incomes.map((inc) => {
                const sharePct =
                  totalIncome > 0
                    ? Math.round((inc.amount / totalIncome) * 1000) / 10
                    : 0;

                return (
                  <div
                    key={inc.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={inc.source}
                          aria-label={`Nama sumber ${inc.source}`}
                          onChange={(e) => updateIncome(inc.id, { source: e.target.value })}
                          className="w-full bg-transparent text-sm font-medium text-slate-900 focus:outline-none focus:underline"
                        />
                        <Badge variant="slate" className="tabular-nums shrink-0">
                          {sharePct}%
                        </Badge>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min="0"
                        step="100000"
                        value={inc.amount}
                        aria-label={`Nominal ${inc.source}`}
                        onChange={(e) =>
                          updateIncome(inc.id, {
                            amount: Math.max(0, Math.round(Number(e.target.value) || 0)),
                          })
                        }
                        className="h-8 w-36 text-right text-xs font-semibold tabular-nums bg-white"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Hapus ${inc.source}`}
                        onClick={() => removeIncome(inc.id)}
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

      <div className="border-t border-slate-100 px-5 py-3.5 sm:px-6 flex items-center justify-between bg-emerald-50/40 rounded-b-2xl">
        <span className="text-xs font-medium text-slate-600">Total Income Bulanan</span>
        <span className="font-heading text-base font-bold text-[#0F766E] tabular-nums">
          {formatIDR(totalIncome)}
        </span>
      </div>
    </Card>
  );
}
