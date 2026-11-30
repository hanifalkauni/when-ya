'use client';

import { Calendar, Clock, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/primitives';
import { formatDisplayDate, formatIDR, type LocalPlanSummary } from '@/lib/finance';

export function EstimatedGoalsSection({ summary }: { summary: LocalPlanSummary }) {
  return (
    <Card className="border-emerald-200/80">
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-[#0F766E]" />
            4. Estimated Target Financial Goals
          </CardTitle>
          <CardDescription>
            Hanya menampilkan estimasi waktu tercapai untuk goal yang sudah dibudgetkan di section Outcome.
          </CardDescription>
        </div>
        {summary.unbudgetedGoalCount > 0 && (
          <Badge variant="slate" className="shrink-0">
            {summary.unbudgetedGoalCount} goal belum masuk Outcome
          </Badge>
        )}
      </CardHeader>

      <CardContent>
        {summary.estimatedGoals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center space-y-1.5">
            <p className="text-sm font-medium text-slate-700">
              Belum ada financial goal yang dimasukkan ke Outcome.
            </p>
            <p className="text-xs text-slate-500">
              Tambahkan Target Financial Goal di section Outcome di atas untuk melihat estimasi tanggal dan durasi tercapainya.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {summary.estimatedGoals.map((est) => (
              <div
                key={est.goal.id}
                className="rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-white to-emerald-50/40 p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="font-heading text-base font-bold text-slate-900">
                      {est.goal.title}
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      Alokasi Outcome:{' '}
                      <strong className="text-[#0F766E]">
                        {est.monthlyBudget > 0 && `${formatIDR(est.monthlyBudget)}/bln`}
                        {est.monthlyBudget > 0 && est.oneTimeBudget > 0 && ' + '}
                        {est.oneTimeBudget > 0 && `${formatIDR(est.oneTimeBudget)} one-time`}
                        {' '}({est.percentOfIncome}%)
                      </strong>
                    </p>
                  </div>

                  <Badge variant={est.alreadyCompleted ? 'emerald' : 'indigo'} className="tabular-nums">
                    <Calendar className="h-3 w-3" />
                    {est.alreadyCompleted
                      ? 'Sudah Tercapai'
                      : est.completedDateIso
                        ? formatDisplayDate(est.completedDateIso)
                        : est.monthlyBudget === 0
                          ? 'Top-up 1x'
                          : '> 50 tahun'}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-white/90 border border-slate-200/80 p-3 text-xs tabular-nums">
                  <div>
                    <p className="text-slate-500">Estimasi Durasi</p>
                    <p className="font-heading text-sm font-bold text-slate-900">
                      {est.alreadyCompleted
                        ? 'Selesai'
                        : est.monthsNeeded !== null
                          ? `${est.monthsNeeded} bulan (${est.countdownLabel})`
                          : est.monthlyBudget === 0
                            ? 'Top-up 1x — tambah budget bulanan'
                            : '> 50 tahun'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Sisa Kebutuhan</p>
                    <p className="font-heading text-sm font-bold text-slate-900">
                      {formatIDR(est.remainingAmount)}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-slate-600">{est.progressPct}% terkumpul</span>
                    {est.totalYieldEarned > 0 && (
                      <span className="inline-flex items-center gap-1 font-medium text-[#0F766E]">
                        <Sparkles className="h-3 w-3" />+{formatIDR(est.totalYieldEarned, { compact: true })} est. yield
                      </span>
                    )}
                  </div>
                  <Progress value={est.progressPct} />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
