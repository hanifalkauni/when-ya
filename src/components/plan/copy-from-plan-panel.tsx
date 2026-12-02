'use client';

import { useState } from 'react';
import { Copy, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/input';
import type { CopyListMode } from '@/lib/finance/local-plan';

export interface CopyPlanOption {
  id: string;
  name: string;
  count: number;
}

export function CopyFromPlanPanel({
  planId,
  kindLabel,
  options,
  currentCount,
  onCopy,
  onClose,
}: {
  planId: string;
  kindLabel: 'Income' | 'Outcome';
  options: CopyPlanOption[];
  currentCount: number;
  onCopy: (sourcePlanId: string, sourcePlanName: string, mode: CopyListMode) => void;
  onClose: () => void;
}) {
  const defaultOption = options.find((o) => o.count > 0) ?? options[0];
  const [sourcePlanId, setSourcePlanId] = useState<string>(defaultOption?.id ?? '');
  const [mode, setMode] = useState<CopyListMode>(currentCount > 0 ? 'append' : 'replace');

  if (options.length === 0) return null;

  const resolvedSource =
    options.find((o) => o.id === sourcePlanId) ?? defaultOption ?? options[0]!;

  const selectId = `copy-${kindLabel.toLowerCase()}-src-${planId}`;

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5]">
          <Copy className="h-3.5 w-3.5" />
          Salin daftar {kindLabel} dari plan lain
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Tutup salin ${kindLabel}`}
          className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-slate-700 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
        <div className="sm:col-span-6 space-y-1">
          <Label htmlFor={selectId}>Pilih Plan Sumber</Label>
          <select
            id={selectId}
            value={resolvedSource.id}
            onChange={(e) => setSourcePlanId(e.target.value)}
            className="flex h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
          >
            {options.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.name} ({opt.count} item)
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3 space-y-1">
          <span className="block text-xs font-medium text-slate-700 leading-none">Mode</span>
          <div
            role="group"
            aria-label={`Mode salin ${kindLabel}`}
            className="inline-flex h-8 w-full rounded-lg bg-white p-0.5 border border-slate-200 text-[11px]"
          >
            <button
              type="button"
              onClick={() => setMode('append')}
              className={`flex-1 rounded-md px-1.5 transition-colors cursor-pointer ${
                mode === 'append'
                  ? 'bg-[#4F46E5] font-semibold text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tambah
            </button>
            <button
              type="button"
              onClick={() => setMode('replace')}
              className={`flex-1 rounded-md px-1.5 transition-colors cursor-pointer ${
                mode === 'replace'
                  ? 'bg-[#4F46E5] font-semibold text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ganti
            </button>
          </div>
        </div>

        <div className="sm:col-span-3">
          <Button
            type="button"
            size="sm"
            variant="indigo"
            disabled={resolvedSource.count === 0}
            onClick={() => onCopy(resolvedSource.id, resolvedSource.name, mode)}
            className="h-8 w-full text-xs"
          >
            <Copy className="h-3 w-3" />
            Salin ({resolvedSource.count})
          </Button>
        </div>
      </div>

      {resolvedSource.count === 0 ? (
        <p className="text-[11px] text-slate-500">
          Plan sumber ini belum memiliki item {kindLabel.toLowerCase()}.
        </p>
      ) : mode === 'replace' && currentCount > 0 ? (
        <p className="text-[11px] text-[#B45309]">
          Mode Ganti akan menimpa {currentCount} item {kindLabel.toLowerCase()} yang ada saat ini.
        </p>
      ) : null}
    </div>
  );
}
