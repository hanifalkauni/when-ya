import { formatDisplayDate } from './date-utils';
import { formatIDR } from './format';
import type {
  EvaluatedScenarioPlan,
  LocalGoal,
  MultiPlanComparison,
} from './local-plan';

export type AiExportFormat = 'markdown' | 'json';

export interface AiContextExportOptions {
  format?: AiExportFormat;
  selectedPlanId?: string | 'all';
  includePromptTemplate?: boolean;
  includeInactiveOutcomes?: boolean;
}

const DEFAULT_AI_PROMPT_INSTRUCTION = `Tolong bertindak sebagai perencana keuangan pribadi (CFP) yang objektif dan analitis. Berdasarkan data Target Financial Goal, pemasukan (termasuk gaji bulanan & pendapatan tahunan seperti THR/Bonus), daftar pengeluaran & alokasi goal (baik nominal maupun persentase income), serta perbandingan antar skenario plan di bawah ini, mohon berikan analisa meliputi:
1. Evaluasi kesehatan cashflow (rasio biaya hidup, tabungan/alokasi goal, beban one-time, dan margin keamanan).
2. Perbandingan antar skenario plan: mana yang paling realistis, berkelanjutan, dan seimbang antara kecepatan mencapai goal vs kenyamanan cashflow.
3. Rekomendasi optimasi konkret (item pengeluaran yang bisa ditekan, penyesuaian persentase/nominal alokasi goal, atau pemanfaatan item nonaktif sebagai simulasi).
4. Identifikasi risiko (risiko defisit, ketergantungan pada bonus/THR tahunan, atau goal yang terlalu lama tercapai) dan langkah mitigasi.`;

function escapeMarkdownCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function formatPlanMarkdownSection(
  ep: EvaluatedScenarioPlan,
  isOptimal: boolean,
  includeInactiveOutcomes: boolean
): string[] {
  const { plan, summary } = ep;
  const lines: string[] = [];

  const statusTags: string[] = [];
  if (isOptimal && !summary.isOverBudget) statusTags.push('Paling Optimal');
  if (summary.isOverBudget) statusTags.push('Over-Budget / Defisit');
  const tagSuffix = statusTags.length > 0 ? ` [${statusTags.join(', ')}]` : '';

  lines.push(`### Skenario: ${plan.name}${tagSuffix}`);
  lines.push('');
  lines.push('- **Ringkasan Cashflow:**');
  lines.push(
    `  - Rata-rata Income / Bulan: ${formatIDR(summary.totalIncome)}${
      summary.totalAnnualIncome > 0
        ? ` (Rutin ${formatIDR(summary.totalMonthlyIncome)}/bln + Tahunan ${formatIDR(summary.totalAnnualIncome)}/thn ≈ ${formatIDR(summary.totalAnnualIncomeMonthlyEquivalent)}/bln)`
        : ''
    }`
  );
  lines.push(
    `  - Total Outcome Aktif: ${formatIDR(summary.totalOutcome)} (${summary.outcomePercentOfIncome.toFixed(1)}% dari income)`
  );
  lines.push(
    `  - Expense Bulanan: ${formatIDR(summary.totalMonthlyExpenseOutcome)} (${summary.monthlyExpensePercentOfIncome.toFixed(1)}%)`
  );
  lines.push(
    `  - Alokasi Target Goal: ${formatIDR(summary.totalGoalOutcome)} (${summary.goalPercentOfIncome.toFixed(1)}%)`
  );
  lines.push(
    `  - Outcome One-Time: ${formatIDR(summary.totalOneTimeOutcome)} (${summary.oneTimePercentOfIncome.toFixed(1)}%)`
  );
  lines.push(
    `  - Sisa Cashflow Bulanan (Rutin): ${formatIDR(summary.recurringRemainingCashflow, { signed: true })}`
  );
  if (summary.totalOneTimeOutcome > 0) {
    lines.push(
      `  - Sisa Cashflow Bulan Pertama (setelah One-Time): ${formatIDR(summary.remainingCashflow, { signed: true })}`
    );
  }
  lines.push('');

  // Incomes
  lines.push(`- **Daftar Income (${summary.incomesWithMonthly.length} item):**`);
  if (summary.incomesWithMonthly.length === 0) {
    lines.push('  - _(Belum ada income)_');
  } else {
    for (const inc of summary.incomesWithMonthly) {
      if (inc.frequency === 'annual') {
        lines.push(
          `  - ${inc.source} [Tahunan]: ${formatIDR(inc.amount)}/thn (≈ ${formatIDR(inc.monthlyEquivalent)}/bln, ${inc.sharePercent.toFixed(1)}%)`
        );
      } else {
        lines.push(
          `  - ${inc.source} [Monthly]: ${formatIDR(inc.amount)}/bln (${inc.sharePercent.toFixed(1)}%)`
        );
      }
    }
  }
  lines.push('');

  // Active Outcomes
  const activeOutcomes = summary.outcomesWithPercent.filter((o) => o.enabled);
  const inactiveOutcomes = summary.outcomesWithPercent.filter((o) => !o.enabled);

  lines.push(`- **Daftar Outcome Aktif (${activeOutcomes.length} item):**`);
  if (activeOutcomes.length === 0) {
    lines.push('  - _(Belum ada outcome aktif)_');
  } else {
    for (const out of activeOutcomes) {
      const catLabel = out.type === 'goal' ? `Goal: ${out.goalTitle ?? 'Goal'}` : 'Expense';
      const freqLabel =
        out.frequency === 'one_time'
          ? out.installmentMonths > 1
            ? `Cicilan ${out.installmentMonths} bln`
            : 'One-Time'
          : 'Monthly';
      const tenorSuffix =
        out.frequency === 'one_time' && out.installmentMonths > 1
          ? `/bln (Total ${formatIDR(out.totalAmount)})`
          : '';
      const modeDetail =
        out.valueMode === 'percent'
          ? `${out.percent ?? out.percentOfIncome}% dari income → ${formatIDR(out.amount)}${tenorSuffix}`
          : `${formatIDR(out.amount)}${tenorSuffix} (${out.percentOfIncome.toFixed(1)}% dari income)`;
      lines.push(`  - ${out.title} [${catLabel} | ${freqLabel}]: ${modeDetail}`);
    }
  }

  if (includeInactiveOutcomes && inactiveOutcomes.length > 0) {
    lines.push('');
    lines.push(
      `- **Outcome Nonaktif / Simulasi Take-Out (${inactiveOutcomes.length} item — tidak dihitung dalam cashflow):**`
    );
    for (const out of inactiveOutcomes) {
      const catLabel = out.type === 'goal' ? `Goal: ${out.goalTitle ?? 'Goal'}` : 'Expense';
      const freqLabel =
        out.frequency === 'one_time'
          ? out.installmentMonths > 1
            ? `Cicilan ${out.installmentMonths} bln`
            : 'One-Time'
          : 'Monthly';
      const valLabel =
        out.valueMode === 'percent'
          ? `${out.percent ?? 0}% (≈ ${formatIDR(out.amount)}${out.installmentMonths > 1 ? `/bln, Total ${formatIDR(out.totalAmount)}` : ''})`
          : out.installmentMonths > 1
            ? `${formatIDR(out.amount)}/bln (Total ${formatIDR(out.totalAmount)})`
            : formatIDR(out.amount);
      lines.push(`  - [Nonaktif] ${out.title} [${catLabel} | ${freqLabel}]: ${valLabel}`);
    }
  }
  lines.push('');

  // Estimated Goals
  lines.push(`- **Estimasi Pencapaian Goal (${summary.estimatedGoals.length} goal ter-budget):**`);
  if (summary.estimatedGoals.length === 0) {
    lines.push('  - _(Belum ada goal yang dialokasikan di plan ini)_');
  } else {
    for (const est of summary.estimatedGoals) {
      const budgetParts: string[] = [];
      if (est.monthlyBudget > 0) budgetParts.push(`${formatIDR(est.monthlyBudget)}/bln`);
      if (est.oneTimeBudget > 0) budgetParts.push(`+${formatIDR(est.oneTimeBudget)} one-time`);
      const budgetText = budgetParts.join(' ') || formatIDR(0);

      const etaText = est.alreadyCompleted
        ? 'Sudah Tercapai'
        : est.unreachableHorizon
          ? '> 50 Tahun (perlu tambah alokasi)'
          : `${est.countdownLabel}${est.completedDateIso ? ` (Est: ${formatDisplayDate(est.completedDateIso)}${est.monthsNeeded !== null ? `, ${est.monthsNeeded} bln` : ''})` : ''}`;

      lines.push(
        `  - ${est.goal.title}: alokasi ${budgetText} (${est.percentOfIncome.toFixed(1)}% income) → ${etaText}`
      );
    }
  }
  lines.push('');

  return lines;
}

/**
 * Serializes local financial goals, multi-plan scenarios, and side-by-side comparisons
 * into a clean Markdown or JSON context ready to paste into an external AI assistant.
 */
export function buildAiAnalysisContext(params: {
  goals: LocalGoal[];
  comparison: MultiPlanComparison;
  todayIso: string;
  options?: AiContextExportOptions;
}): string {
  const { goals, comparison, todayIso, options } = params;
  const format: AiExportFormat = options?.format ?? 'markdown';
  const selectedPlanId = options?.selectedPlanId ?? 'all';
  const includePromptTemplate = options?.includePromptTemplate ?? true;
  const includeInactiveOutcomes = options?.includeInactiveOutcomes ?? true;

  const filteredPlans =
    selectedPlanId === 'all'
      ? comparison.evaluatedPlans
      : comparison.evaluatedPlans.filter((ep) => ep.plan.id === selectedPlanId);

  const selectedPlans =
    filteredPlans.length > 0 ? filteredPlans : comparison.evaluatedPlans;

  const bestPlanName =
    comparison.evaluatedPlans.find(
      (ep) => ep.plan.id === comparison.bestOverallPlanId
    )?.plan.name ?? null;

  if (format === 'json') {
    const payload = {
      generatedAt: todayIso,
      currency: 'IDR',
      ...(includePromptTemplate
        ? { promptInstruction: DEFAULT_AI_PROMPT_INSTRUCTION }
        : {}),
      scope: selectedPlanId === 'all' ? 'all_plans' : 'single_plan',
      bestOverallPlanId: comparison.bestOverallPlanId,
      bestOverallPlanName: bestPlanName,
      goals: goals.map((g) => ({
        id: g.id,
        title: g.title,
        category: g.category,
        targetAmount: g.targetAmount,
        currentBalance: g.currentBalance,
        remainingAmount: Math.max(0, g.targetAmount - g.currentBalance),
        expectedAnnualYieldPct: g.expectedAnnualYieldBps / 100,
      })),
      ...(selectedPlanId === 'all'
        ? {
            goalComparison: comparison.goalRows.map((row) => ({
              goalId: row.goal.id,
              goalTitle: row.goal.title,
              fastestPlanId: row.fastestPlanId,
              plans: row.cells.map((cell) => ({
                planId: cell.planId,
                planName: cell.planName,
                isBudgeted: cell.isBudgeted,
                monthlyBudget: cell.monthlyBudget,
                oneTimeBudget: cell.oneTimeBudget,
                percentOfIncome: cell.percentOfIncome,
                completedDateIso: cell.completedDateIso,
                monthsNeeded: cell.monthsNeeded,
                countdownLabel: cell.countdownLabel,
                isFastest: cell.isFastest,
                daysFasterThanSlowest: cell.daysFasterThanSlowest,
                isOverBudget: cell.isOverBudget,
              })),
            })),
          }
        : {}),
      plans: selectedPlans.map((ep) => {
        const activeOutcomes = ep.summary.outcomesWithPercent.filter((o) => o.enabled);
        const inactiveOutcomes = ep.summary.outcomesWithPercent.filter((o) => !o.enabled);
        return {
          id: ep.plan.id,
          name: ep.plan.name,
          isOptimal:
            ep.plan.id === comparison.bestOverallPlanId && !ep.summary.isOverBudget,
          summary: {
            totalMonthlyAverageIncome: ep.summary.totalIncome,
            totalRoutineMonthlyIncome: ep.summary.totalMonthlyIncome,
            totalAnnualIncome: ep.summary.totalAnnualIncome,
            totalAnnualIncomeMonthlyEquivalent:
              ep.summary.totalAnnualIncomeMonthlyEquivalent,
            totalOutcome: ep.summary.totalOutcome,
            totalMonthlyExpenseOutcome: ep.summary.totalMonthlyExpenseOutcome,
            totalOneTimeExpenseOutcome: ep.summary.totalOneTimeExpenseOutcome,
            totalGoalOutcome: ep.summary.totalGoalOutcome,
            totalOneTimeOutcome: ep.summary.totalOneTimeOutcome,
            recurringRemainingCashflow: ep.summary.recurringRemainingCashflow,
            remainingCashflowAfterOneTime: ep.summary.remainingCashflow,
            outcomePercentOfIncome: ep.summary.outcomePercentOfIncome,
            goalPercentOfIncome: ep.summary.goalPercentOfIncome,
            isOverBudget: ep.summary.isOverBudget,
            inactiveOutcomeCount: ep.summary.inactiveOutcomeCount,
          },
          incomes: ep.summary.incomesWithMonthly.map((inc) => ({
            source: inc.source,
            frequency: inc.frequency,
            amount: inc.amount,
            monthlyEquivalent: inc.monthlyEquivalent,
            sharePercent: inc.sharePercent,
          })),
          activeOutcomes: activeOutcomes.map((out) => ({
            title: out.title,
            type: out.type,
            frequency: out.frequency,
            installmentMonths: out.installmentMonths,
            valueMode: out.valueMode,
            percentInput: out.percent ?? null,
            totalAmount: out.totalAmount,
            resolvedAmount: out.amount,
            percentOfIncome: out.percentOfIncome,
            goalTitle: out.goalTitle ?? null,
          })),
          ...(includeInactiveOutcomes
            ? {
                inactiveOutcomes: inactiveOutcomes.map((out) => ({
                  title: out.title,
                  type: out.type,
                  frequency: out.frequency,
                  installmentMonths: out.installmentMonths,
                  valueMode: out.valueMode,
                  percentInput: out.percent ?? null,
                  totalAmount: out.totalAmount,
                  referenceAmount: out.amount,
                  goalTitle: out.goalTitle ?? null,
                })),
              }
            : {}),
          estimatedGoals: ep.summary.estimatedGoals.map((est) => ({
            goalTitle: est.goal.title,
            monthlyBudget: est.monthlyBudget,
            oneTimeBudget: est.oneTimeBudget,
            percentOfIncome: est.percentOfIncome,
            remainingAmount: est.remainingAmount,
            progressPct: est.progressPct,
            completedDateIso: est.completedDateIso,
            monthsNeeded: est.monthsNeeded,
            countdownLabel: est.countdownLabel,
            alreadyCompleted: est.alreadyCompleted,
            unreachableHorizon: est.unreachableHorizon,
          })),
        };
      }),
    };

    return JSON.stringify(payload, null, 2);
  }

  const lines: string[] = [];

  if (includePromptTemplate) {
    lines.push('## Instruksi Analisa (Prompt untuk AI)');
    lines.push('');
    lines.push(DEFAULT_AI_PROMPT_INSTRUCTION);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  lines.push('# Konteks Perencanaan Keuangan (when-ya /plan)');
  lines.push('');
  lines.push(`- **Tanggal Referensi:** ${todayIso}`);
  lines.push('- **Mata Uang:** IDR (Rupiah)');
  lines.push(`- **Jumlah Target Financial Goal:** ${goals.length}`);
  lines.push(
    `- **Cakupan Skenario Plan:** ${selectedPlans.length} plan${
      selectedPlanId === 'all' && bestPlanName
        ? ` (Rekomendasi Sistem Saat Ini: ${bestPlanName})`
        : ''
    }`
  );
  lines.push('');

  // Section 1: Goals
  lines.push('## 1. Target Financial Goals');
  lines.push('');
  if (goals.length === 0) {
    lines.push('_Belum ada target financial goal yang ditambahkan._');
  } else {
    lines.push('| Goal | Kategori | Target | Saldo Awal | Kurang | Imbal Hasil / Thn |');
    lines.push('| --- | --- | ---: | ---: | ---: | ---: |');
    for (const goal of goals) {
      const remaining = Math.max(0, goal.targetAmount - goal.currentBalance);
      lines.push(
        `| ${escapeMarkdownCell(goal.title)} | ${goal.category} | ${formatIDR(goal.targetAmount)} | ${formatIDR(goal.currentBalance)} | ${formatIDR(remaining)} | ${(goal.expectedAnnualYieldBps / 100).toFixed(2)}% |`
      );
    }
  }
  lines.push('');

  // Section 2: Side-by-Side Comparison when exporting all >= 2 plans
  if (selectedPlanId === 'all' && selectedPlans.length >= 2) {
    lines.push('## 2. Perbandingan Antar Skenario Plan');
    lines.push('');
    lines.push('### Ringkasan Cashflow');
    lines.push('');
    lines.push(
      `| Metrik | ${selectedPlans.map((ep) => escapeMarkdownCell(ep.plan.name)).join(' | ')} |`
    );
    lines.push(`| --- | ${selectedPlans.map(() => '---:').join(' | ')} |`);
    lines.push(
      `| Rata-rata Income / Bln | ${selectedPlans.map((ep) => formatIDR(ep.summary.totalIncome)).join(' | ')} |`
    );
    lines.push(
      `| Income Tahunan (THR/Bonus) | ${selectedPlans.map((ep) => `${formatIDR(ep.summary.totalAnnualIncome)}/thn`).join(' | ')} |`
    );
    lines.push(
      `| Outcome Bulanan | ${selectedPlans.map((ep) => formatIDR(ep.summary.totalMonthlyOutcome)).join(' | ')} |`
    );
    lines.push(
      `| Outcome One-Time | ${selectedPlans.map((ep) => formatIDR(ep.summary.totalOneTimeOutcome)).join(' | ')} |`
    );
    lines.push(
      `| Total Alokasi Goal | ${selectedPlans
        .map(
          (ep) =>
            `${formatIDR(ep.summary.totalGoalOutcome)} (${ep.summary.goalPercentOfIncome.toFixed(1)}%)`
        )
        .join(' | ')} |`
    );
    lines.push(
      `| Sisa Cashflow Bulanan | ${selectedPlans
        .map((ep) => formatIDR(ep.summary.recurringRemainingCashflow, { signed: true }))
        .join(' | ')} |`
    );
    lines.push('');

    if (comparison.goalRows.length > 0) {
      lines.push('### Perbandingan Estimasi Tercapai Goal');
      lines.push('');
      lines.push(
        `| Target Goal | ${selectedPlans.map((ep) => escapeMarkdownCell(ep.plan.name)).join(' | ')} |`
      );
      lines.push(`| --- | ${selectedPlans.map(() => '---').join(' | ')} |`);
      for (const row of comparison.goalRows) {
        const cellTexts = row.cells.map((cell) => {
          if (!cell.isBudgeted) return 'Tidak di-budget';
          if (cell.alreadyCompleted) return 'Sudah Tercapai';
          if (cell.unreachableHorizon) {
            return `> 50 Tahun (${formatIDR(cell.monthlyBudget)}/bln)`;
          }
          const fastestMark = cell.isFastest ? ' ★ Tercepat' : '';
          return `${cell.countdownLabel} (${formatIDR(cell.monthlyBudget)}/bln, ${cell.percentOfIncome.toFixed(1)}%)${fastestMark}`;
        });
        lines.push(`| ${escapeMarkdownCell(row.goal.title)} | ${cellTexts.join(' | ')} |`);
      }
      lines.push('');
    }
  }

  // Section 3: Detailed Plan Breakdowns
  const detailHeadingNumber = selectedPlanId === 'all' && selectedPlans.length >= 2 ? '3' : '2';
  lines.push(`## ${detailHeadingNumber}. Rincian Skenario Plan`);
  lines.push('');

  for (const ep of selectedPlans) {
    const isOptimal = ep.plan.id === comparison.bestOverallPlanId;
    lines.push(...formatPlanMarkdownSection(ep, isOptimal, includeInactiveOutcomes));
  }

  return lines.join('\n').trim();
}
