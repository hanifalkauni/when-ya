export interface QuickSimParams {
  target: number;
  base: number;
  boost: number;
  sideIncome: number;
  sidePct: number;
  thr: number;
  rate: number;
  months: number;
}

export interface QuickSimPoint {
  month: number;
  label: string;
  acc: number;
  flat: number;
  target: number;
}

export interface QuickSimResult {
  points: QuickSimPoint[];
  accGoalMonth: number | null;
  flatGoalMonth: number | null;
  finalAcc: number;
  finalFlat: number;
  sideNet: number;
  accEtaText: string;
  flatEtaText: string;
  timeSavedLabel: string;
}

export const QUICK_SIM_DEFAULTS: QuickSimParams = {
  target: 75_000_000,
  base: 1_000_000,
  boost: 2_750_000,
  sideIncome: 0,
  sidePct: 80,
  thr: 5_354_400,
  rate: 4.5,
  months: 30,
};

const QUICK_SIM_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

const PARAM_BOUNDS: Record<keyof QuickSimParams, { min: number; max: number; integer?: boolean }> = {
  target: { min: 30_000_000, max: 150_000_000, integer: true },
  base: { min: 500_000, max: 3_000_000, integer: true },
  boost: { min: 1_000_000, max: 6_000_000, integer: true },
  sideIncome: { min: 0, max: 10_000_000, integer: true },
  sidePct: { min: 0, max: 100 },
  thr: { min: 0, max: 15_000_000, integer: true },
  rate: { min: 0, max: 10 },
  months: { min: 12, max: 75, integer: true },
};

/**
 * Calculates cumulative balance at month `t` for both the snowball + yield strategy
 * (`acc`) and the flat Rp1M/month + THR baseline (`flat`).
 */
export function calculateQuickSimPoint(
  t: number,
  params: QuickSimParams
): { acc: number; flat: number } {
  if (t <= 0) return { acc: 0, flat: 0 };

  const r = params.rate / 100 / 12;
  const sideNet = params.sideIncome * (params.sidePct / 100);
  const effectiveBase = params.base + sideNet;
  const effectiveBoost = params.boost + sideNet;
  let monthlyAcc = 0;

  if (t <= 3) {
    monthlyAcc =
      r > 0
        ? effectiveBase * ((Math.pow(1 + r, t) - 1) / r)
        : effectiveBase * t;
  } else {
    const first3 =
      r > 0
        ? effectiveBase * ((Math.pow(1 + r, 3) - 1) / r)
        : effectiveBase * 3;
    const after3 =
      r > 0
        ? effectiveBoost * ((Math.pow(1 + r, t - 3) - 1) / r)
        : effectiveBoost * (t - 3);
    monthlyAcc = first3 * Math.pow(1 + r, t - 3) + after3;
  }

  const thrTotal = Math.floor(t / 12) * params.thr;
  const acc = monthlyAcc + thrTotal;
  const flat = 1_000_000 * t + thrTotal;

  return { acc, flat };
}

/**
 * Formats estimated target achievement month relative to December 2026.
 */
export function getQuickSimEtaText(monthIndex: number | null): string {
  if (!monthIndex || monthIndex <= 0) return 'Belum tercapai dalam 10 thn';
  const baseDate = new Date(Date.UTC(2026, 11, 1));
  baseDate.setUTCMonth(baseDate.getUTCMonth() + monthIndex);
  const monthName = QUICK_SIM_MONTH_NAMES[baseDate.getUTCMonth()] ?? 'Des';
  return `Tercapai bln ke-${monthIndex} (${monthName} ${baseDate.getUTCFullYear()})`;
}

/**
 * Runs the full quick simulation across `0..params.months` and scans up to 120 months
 * for goal completion under both strategies.
 */
export function runQuickSimulation(params: QuickSimParams): QuickSimResult {
  const sideNet = params.sideIncome * (params.sidePct / 100);
  const points: QuickSimPoint[] = [];

  for (let t = 0; t <= params.months; t++) {
    const res = calculateQuickSimPoint(t, params);
    points.push({
      month: t,
      label: `Bln ${t}`,
      acc: res.acc,
      flat: res.flat,
      target: params.target,
    });
  }

  let accGoalMonth: number | null = null;
  let flatGoalMonth: number | null = null;
  for (let t = 1; t <= 120; t++) {
    const res = calculateQuickSimPoint(t, params);
    if (!accGoalMonth && res.acc >= params.target) accGoalMonth = t;
    if (!flatGoalMonth && res.flat >= params.target) flatGoalMonth = t;
    if (accGoalMonth && flatGoalMonth) break;
  }

  const finalRes = calculateQuickSimPoint(params.months, params);
  let timeSavedLabel = '-';
  if (accGoalMonth && flatGoalMonth) {
    const diff = flatGoalMonth - accGoalMonth;
    if (diff > 0) {
      timeSavedLabel = `${diff} Bulan Lebih Cepat`;
    } else if (diff === 0) {
      timeSavedLabel = 'Sama Cepat';
    } else {
      timeSavedLabel = `${Math.abs(diff)} Bulan Lebih Lambat`;
    }
  }

  return {
    points,
    accGoalMonth,
    flatGoalMonth,
    finalAcc: finalRes.acc,
    finalFlat: finalRes.flat,
    sideNet,
    accEtaText: getQuickSimEtaText(accGoalMonth),
    flatEtaText: getQuickSimEtaText(flatGoalMonth),
    timeSavedLabel,
  };
}

/**
 * Safely parses URL search parameters into clamped `QuickSimParams`.
 */
export function parseQuickSimSearchParams(search: string): QuickSimParams {
  const urlParams = new URLSearchParams(search);
  const next: QuickSimParams = { ...QUICK_SIM_DEFAULTS };

  (Object.keys(PARAM_BOUNDS) as Array<keyof QuickSimParams>).forEach((key) => {
    const raw = urlParams.get(key);
    if (raw === null || raw.trim() === '') return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const { min, max, integer } = PARAM_BOUNDS[key];
    const clamped = Math.min(max, Math.max(min, parsed));
    next[key] = integer ? Math.round(clamped) : clamped;
  });

  return next;
}
