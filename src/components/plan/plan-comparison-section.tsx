'use client';

import { ArrowRightLeft, Info, Trophy, Zap } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDisplayDate } from '@/lib/finance/date-utils';
import { formatIDR } from '@/lib/finance/format';
import type { MultiPlanComparison } from '@/lib/finance/local-plan';
import { cn } from '@/lib/utils';

function formatSpeedDelta(days: number): string {
  if (days >= 60) {
    const months = Math.round(days / 30.4375);
    return `${months} bln lebih cepat`;
  }
  return `${days} hari lebih cepat`;
}

export function PlanComparisonSection({
  comparison,
}: {
  comparison: MultiPlanComparison;
}) {
  const { evaluatedPlans, goalRows, bestOverallPlanId } = comparison;

  if (evaluatedPlans.length === 0) return null;

  return (
    <Card className="border-slate-200">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
              <ArrowRightLeft className="h-4.5 w-4.5" />
            </span>
            <div>
              <CardTitle>Perbandingan Skenario Plan</CardTitle>
              <CardDescription>
                Bandingkan arus kas dan estimasi waktu pencapaian setiap target financial goal antar plan
              </CardDescription>
            </div>
          </div>
          <Badge variant="indigo" className="tabular-nums">
            {evaluatedPlans.length} Plan Aktif
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {evaluatedPlans.length === 1 ? (
          <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-slate-700">
            <Info className="h-4 w-4 shrink-0 text-[#4F46E5]" />
            <span>
              Saat ini baru ada 1 plan. Klik <strong>+ Tambah Plan</strong> atau tombol{' '}
              <strong>Duplikat</strong> pada plan di bawah untuk membandingkan beberapa skenario
              income dan outcome secara berdampingan.
            </span>
          </div>
        ) : null}

        {/* Table 1: Cashflow Comparison */}
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Ringkasan Cashflow Antar Plan
          </h4>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80">
                  <th className="px-3.5 py-2.5 font-semibold text-slate-700">Metrik</th>
                  {evaluatedPlans.map((ep) => {
                    const isBest =
                      ep.plan.id === bestOverallPlanId && !ep.summary.isOverBudget;
                    return (
                      <th key={ep.plan.id} className="px-3.5 py-2.5 font-semibold text-slate-900">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{ep.plan.name}</span>
                          {isBest ? (
                            <Badge variant="emerald" className="px-2 py-0.5 text-[10px]">
                              <Trophy className="h-2.5 w-2.5" />
                              Optimal
                            </Badge>
                          ) : null}
                          {ep.summary.isOverBudget ? (
                            <Badge variant="rose" className="px-2 py-0.5 text-[10px]">
                              Over-Budget
                            </Badge>
                          ) : null}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                <tr>
                  <td className="px-3.5 py-2.5 font-medium text-slate-600">Income / Bulan</td>
                  {evaluatedPlans.map((ep) => (
                    <td
                      key={ep.plan.id}
                      className="px-3.5 py-2.5 font-semibold text-[#0F766E] tabular-nums"
                    >
                      <div>{formatIDR(ep.summary.totalIncome)}</div>
                      {ep.summary.totalAnnualIncome > 0 ? (
                        <div className="text-[11px] font-normal text-slate-500">
                          + {formatIDR(ep.summary.totalAnnualIncome)}/thn (THR/Bonus)
                        </div>
                      ) : null}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="px-3.5 py-2.5 font-medium text-slate-600">
                    Outcome Bulanan (Expense + Goal)
                  </td>
                  {evaluatedPlans.map((ep) => (
                    <td key={ep.plan.id} className="px-3.5 py-2.5 text-slate-900 tabular-nums">
                      {formatIDR(ep.summary.totalMonthlyOutcome)}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="px-3.5 py-2.5 font-medium text-slate-600">Outcome One-Time</td>
                  {evaluatedPlans.map((ep) => (
                    <td key={ep.plan.id} className="px-3.5 py-2.5 text-[#D97706] tabular-nums">
                      {formatIDR(ep.summary.totalOneTimeOutcome)}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="px-3.5 py-2.5 font-medium text-slate-600">
                    Total Alokasi Goal
                  </td>
                  {evaluatedPlans.map((ep) => (
                    <td
                      key={ep.plan.id}
                      className="px-3.5 py-2.5 font-medium text-[#4F46E5] tabular-nums"
                    >
                      {formatIDR(ep.summary.totalGoalOutcome)}{' '}
                      <span className="text-xs text-slate-500">
                        ({ep.summary.goalPercentOfIncome.toFixed(1)}%)
                      </span>
                    </td>
                  ))}
                </tr>

                <tr className="bg-slate-50/40">
                  <td className="px-3.5 py-2.5 font-semibold text-slate-700">
                    Sisa Cashflow Bulanan
                  </td>
                  {evaluatedPlans.map((ep) => (
                    <td
                      key={ep.plan.id}
                      className={cn(
                        'px-3.5 py-2.5 font-semibold tabular-nums',
                        ep.summary.recurringRemainingCashflow < 0
                          ? 'text-[#BE123C]'
                          : 'text-[#059669]'
                      )}
                    >
                      {formatIDR(ep.summary.recurringRemainingCashflow, { signed: true })}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Table 2: Goal Estimation Comparison */}
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Perbandingan Estimasi Target Financial Goal
          </h4>

          {goalRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
              Belum ada Target Financial Goal untuk dibandingkan. Tambahkan minimal 1 goal di atas.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[560px] border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80">
                    <th className="px-3.5 py-2.5 font-semibold text-slate-700">
                      Target Financial Goal
                    </th>
                    {evaluatedPlans.map((ep) => (
                      <th key={ep.plan.id} className="px-3.5 py-2.5 font-semibold text-slate-900">
                        {ep.plan.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {goalRows.map((row) => {
                    const remaining = Math.max(
                      0,
                      row.goal.targetAmount - row.goal.currentBalance
                    );
                    const budgetedCellsCount = row.cells.filter((c) => c.isBudgeted).length;

                    return (
                      <tr key={row.goal.id}>
                        <td className="px-3.5 py-3 align-top">
                          <p className="font-semibold text-slate-900">{row.goal.title}</p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            Target {formatIDR(row.goal.targetAmount)} • Kurang{' '}
                            {formatIDR(remaining)}
                          </p>
                        </td>

                        {row.cells.map((cell) => {
                          if (!cell.isBudgeted) {
                            return (
                              <td key={cell.planId} className="px-3.5 py-3 align-top">
                                <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs text-slate-500">
                                  Tidak di-budget
                                </span>
                              </td>
                            );
                          }

                          return (
                            <td
                              key={cell.planId}
                              className={cn(
                                'px-3.5 py-3 align-top',
                                cell.isFastest && budgetedCellsCount > 1
                                  ? 'bg-emerald-50/40'
                                  : ''
                              )}
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {cell.alreadyCompleted ? (
                                    <span className="font-semibold text-[#059669]">
                                      Target Tercapai
                                    </span>
                                  ) : cell.unreachableHorizon ? (
                                    <span className="font-semibold text-[#BE123C]">
                                      &gt; 50 Tahun
                                    </span>
                                  ) : (
                                    <span className="font-semibold text-slate-900 tabular-nums">
                                      {cell.countdownLabel}
                                    </span>
                                  )}

                                  {cell.isFastest && budgetedCellsCount > 1 ? (
                                    <Badge variant="emerald" className="px-2 py-0.5 text-[10px]">
                                      <Zap className="h-2.5 w-2.5" />
                                      Tercepat
                                    </Badge>
                                  ) : null}
                                </div>

                                {cell.completedDateIso &&
                                !cell.alreadyCompleted &&
                                !cell.unreachableHorizon ? (
                                  <p className="text-xs text-slate-500 tabular-nums">
                                    Est: {formatDisplayDate(cell.completedDateIso)}
                                  </p>
                                ) : null}

                                <p className="text-xs text-slate-600 tabular-nums">
                                  {cell.monthlyBudget > 0
                                    ? `${formatIDR(cell.monthlyBudget)}/bln`
                                    : 'Rp0/bln'}
                                  {cell.oneTimeBudget > 0
                                    ? ` + ${formatIDR(cell.oneTimeBudget)} one-time`
                                    : ''}{' '}
                                  ({cell.percentOfIncome.toFixed(1)}%)
                                </p>

                                {cell.daysFasterThanSlowest !== null ? (
                                  <p className="text-[11px] font-medium text-[#059669] tabular-nums">
                                    {formatSpeedDelta(cell.daysFasterThanSlowest)}
                                  </p>
                                ) : null}

                                {cell.isOverBudget ? (
                                  <p className="text-[11px] font-medium text-[#BE123C]">
                                    Catatan: cashflow plan defisit
                                  </p>
                                ) : null}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
