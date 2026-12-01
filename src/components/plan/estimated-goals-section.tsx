'use client';

import { CalendarCheck2, CheckCircle2, Clock, Info, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/primitives';
import { formatDisplayDate } from '@/lib/finance/date-utils';
import { formatIDR } from '@/lib/finance/format';
import type { LocalPlanSummary } from '@/lib/finance/local-plan';

export function EstimatedGoalsSection({
  planName,
  summary,
}: {
  planName: string;
  summary: LocalPlanSummary;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5]">
            <Clock className="h-4 w-4" />
          </span>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              Estimated Target Financial Goal — {planName}
            </h4>
            <p className="text-xs text-slate-500">
              Hanya menampilkan goal yang sudah dimasukkan ke Outcome di plan ini
            </p>
          </div>
        </div>
        <Badge variant="indigo" className="tabular-nums">
          {summary.estimatedGoals.length} Goal Di-budget
        </Badge>
      </div>

      {summary.estimatedGoals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-center text-xs text-slate-600">
          Belum ada target financial goal yang dimasukkan ke Outcome pada{' '}
          <strong className="text-slate-900">{planName}</strong>. Masukkan alokasi goal di kolom
          Outcome di atas untuk melihat estimasi waktu tercapainya.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {summary.estimatedGoals.map((est) => (
            <div
              key={est.goal.id}
              className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {est.goal.title}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Saldo {formatIDR(est.goal.currentBalance)} / Target{' '}
                    {formatIDR(est.goal.targetAmount)}
                  </p>
                </div>
                {est.alreadyCompleted ? (
                  <Badge variant="emerald" className="shrink-0">
                    <CheckCircle2 className="h-3 w-3" />
                    Tercapai
                  </Badge>
                ) : est.unreachableHorizon ? (
                  <Badge variant="rose" className="shrink-0">
                    &gt; 50 Tahun
                  </Badge>
                ) : (
                  <Badge variant="emerald" className="shrink-0 tabular-nums font-semibold">
                    <CalendarCheck2 className="h-3 w-3" />
                    {est.countdownLabel}
                  </Badge>
                )}
              </div>

              <Progress value={est.progressPct} />

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 text-slate-600 tabular-nums">
                  {est.monthlyBudget > 0 ? (
                    <span className="font-medium text-slate-900">
                      {formatIDR(est.monthlyBudget)}/bln
                    </span>
                  ) : null}
                  {est.oneTimeBudget > 0 ? (
                    <span className="text-[#D97706] font-medium">
                      + {formatIDR(est.oneTimeBudget)} one-time
                    </span>
                  ) : null}
                  <span className="text-slate-400">•</span>
                  <span>{est.percentOfIncome.toFixed(1)}% income</span>
                </div>

                <div className="text-right text-slate-600 tabular-nums">
                  {est.alreadyCompleted ? (
                    <span className="font-medium text-[#059669]">Target terpenuhi</span>
                  ) : est.completedDateIso && !est.unreachableHorizon ? (
                    <span>
                      Est:{' '}
                      <strong className="text-slate-900">
                        {formatDisplayDate(est.completedDateIso)}
                      </strong>
                      {est.monthsNeeded !== null ? ` (${est.monthsNeeded} bln)` : ''}
                    </span>
                  ) : (
                    <span className="text-[#BE123C]">Perlu tambah alokasi bulanan</span>
                  )}
                </div>
              </div>

              {est.totalYieldEarned > 0 ? (
                <div className="flex items-center gap-1 text-[11px] text-[#059669] tabular-nums">
                  <Sparkles className="h-3 w-3" />
                  <span>
                    Estimasi imbal hasil ({(est.goal.expectedAnnualYieldBps / 100).toFixed(1)}%
                    /thn): +{formatIDR(est.totalYieldEarned)}
                  </span>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {summary.unbudgetedGoalCount > 0 ? (
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>
            {summary.unbudgetedGoalCount} target goal lainnya belum dimasukkan ke Outcome pada plan
            ini sehingga tidak dihitung di estimasi plan ini.
          </span>
        </div>
      ) : null}
    </div>
  );
}
