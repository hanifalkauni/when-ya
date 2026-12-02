'use client';

import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Layers,
  Pencil,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatIDR } from '@/lib/finance/format';
import type {
  LocalGoal,
  LocalPlanSummary,
  LocalScenarioPlan,
} from '@/lib/finance/local-plan';
import { cn } from '@/lib/utils';
import { EstimatedGoalsSection } from './estimated-goals-section';
import { IncomeSection } from './income-section';
import { OutcomeSection } from './outcome-section';

export function PlanCard({
  plan,
  summary,
  goals,
  isBestOverall,
  canDelete,
  preselectedGoalId,
  onClearPreselectedGoal,
  onRename,
  onDuplicate,
  onRemove,
}: {
  plan: LocalScenarioPlan;
  summary: LocalPlanSummary;
  goals: LocalGoal[];
  isBestOverall: boolean;
  canDelete: boolean;
  preselectedGoalId: string | null;
  onClearPreselectedGoal: () => void;
  onRename: (name: string) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState(plan.name);

  const startRename = () => {
    setDraftName(plan.name);
    setIsRenaming(true);
  };

  const commitRename = () => {
    const trimmed = draftName.trim();
    if (trimmed) {
      onRename(trimmed);
    }
    setIsRenaming(false);
  };

  return (
    <Card
      id={`plan-card-${plan.id}`}
      className={cn(
        'overflow-hidden transition-shadow',
        summary.isOverBudget
          ? 'border-rose-300 ring-1 ring-rose-200/70'
          : isBestOverall
            ? 'border-emerald-300 ring-1 ring-emerald-200/70'
            : 'border-slate-200'
      )}
    >
      <CardHeader className="border-b border-slate-100 bg-slate-50/70 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            {isRenaming ? (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitRename();
                    } else if (e.key === 'Escape') {
                      setIsRenaming(false);
                    }
                  }}
                  className="h-9 max-w-sm bg-white font-semibold"
                  aria-label="Nama skenario plan"
                  autoFocus
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={commitRename}
                  aria-label="Simpan nama plan"
                >
                  <Check className="h-3.5 w-3.5" />
                  Simpan
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setIsRenaming(false)}
                  aria-label="Batal ubah nama plan"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F766E]/10 text-[#0F766E]">
                  <Layers className="h-4 w-4" />
                </span>
                <h3 className="font-heading text-lg font-semibold tracking-tight text-slate-900">
                  {plan.name}
                </h3>
                <button
                  type="button"
                  onClick={startRename}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
                  aria-label={`Ubah nama ${plan.name}`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>

                {isBestOverall && !summary.isOverBudget ? (
                  <Badge variant="emerald">
                    <Trophy className="h-3 w-3" />
                    Paling Optimal
                  </Badge>
                ) : null}

                {summary.isOverBudget ? (
                  <Badge variant="rose">Over-Budget</Badge>
                ) : null}

                {summary.estimatedGoals.length > 0 ? (
                  <Badge variant="indigo" className="tabular-nums">
                    {summary.estimatedGoals.length} Goal Aktif
                  </Badge>
                ) : null}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onDuplicate}
              className="h-8 text-xs"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplikat
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onRemove}
              disabled={!canDelete}
              title={
                canDelete
                  ? `Hapus ${plan.name}`
                  : 'Minimal harus ada 1 plan aktif'
              }
              className="h-8 text-xs text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-[#BE123C]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setIsCollapsed((v) => !v)}
              className="h-8 text-xs"
              aria-expanded={!isCollapsed}
            >
              {isCollapsed ? (
                <>
                  Buka <ChevronDown className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Ringkas <ChevronUp className="h-3.5 w-3.5" />
                </>
              )}
            </Button>
          </div>
        </div>

        {/* 4-Metric Plan Summary Strip */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
            <p className="text-[11px] font-medium text-slate-500">
              {summary.totalAnnualIncome > 0 ? 'Rata-rata Income / Bln' : 'Income Bulanan'}
            </p>
            <p className="text-sm font-semibold text-[#0F766E] tabular-nums">
              {formatIDR(summary.totalIncome)}
            </p>
            {summary.totalAnnualIncome > 0 ? (
              <p className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
                Rutin {formatIDR(summary.totalMonthlyIncome)} + {formatIDR(summary.totalAnnualIncome)}/thn
              </p>
            ) : null}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
            <p className="text-[11px] font-medium text-slate-500">
              Total Outcome ({summary.outcomePercentOfIncome.toFixed(1)}%)
            </p>
            <p className="text-sm font-semibold text-slate-900 tabular-nums">
              {formatIDR(summary.totalOutcome)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
            <p className="text-[11px] font-medium text-slate-500">Alokasi Goal</p>
            <p className="text-sm font-semibold text-[#4F46E5] tabular-nums">
              {formatIDR(summary.totalGoalOutcome)}{' '}
              <span className="text-xs font-normal text-slate-500">
                ({summary.goalPercentOfIncome.toFixed(1)}%)
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
            <p className="text-[11px] font-medium text-slate-500">Sisa Cashflow / Bln</p>
            <p
              className={cn(
                'text-sm font-semibold tabular-nums',
                summary.recurringRemainingCashflow < 0 ? 'text-[#BE123C]' : 'text-[#059669]'
              )}
            >
              {formatIDR(summary.recurringRemainingCashflow, { signed: true })}
            </p>
          </div>
        </div>
      </CardHeader>

      {!isCollapsed ? (
        <CardContent className="space-y-5 pt-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <IncomeSection planId={plan.id} summary={summary} />
            <OutcomeSection
              planId={plan.id}
              summary={summary}
              goals={goals}
              preselectedGoalId={preselectedGoalId}
              onClearPreselectedGoal={onClearPreselectedGoal}
            />
          </div>

          <EstimatedGoalsSection planName={plan.name} summary={summary} />
        </CardContent>
      ) : null}
    </Card>
  );
}
