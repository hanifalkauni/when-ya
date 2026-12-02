import { describe, expect, it } from 'vitest';
import {
  calculateQuickSimPoint,
  getQuickSimEtaText,
  parseQuickSimSearchParams,
  QUICK_SIM_DEFAULTS,
  runQuickSimulation,
} from '../index';

describe('Quick Simulation Engine', () => {
  it('computes snowball compounding after month 3, flat baseline, and annual THR injections', () => {
    expect(calculateQuickSimPoint(0, QUICK_SIM_DEFAULTS)).toEqual({ acc: 0, flat: 0 });

    // Month 3 with 0% rate -> exactly 3 * base (1M * 3 = 3M)
    const zeroRate = { ...QUICK_SIM_DEFAULTS, rate: 0 };
    expect(calculateQuickSimPoint(3, zeroRate)).toEqual({
      acc: 3_000_000,
      flat: 3_000_000,
    });

    // Month 12 with 0% rate -> 3 * 1M + 9 * 2.75M + 1 * THR (5,354,400)
    const m12Zero = calculateQuickSimPoint(12, zeroRate);
    expect(m12Zero.acc).toBe(3_000_000 + 9 * 2_750_000 + 5_354_400);
    expect(m12Zero.flat).toBe(12_000_000 + 5_354_400);

    // Side job income allocation adds sideIncome * (sidePct / 100) every month
    const withSideZero = calculateQuickSimPoint(4, {
      ...zeroRate,
      sideIncome: 2_000_000,
      sidePct: 50, // +1M/bln
    });
    expect(withSideZero.acc).toBe(3 * 2_000_000 + 1 * 3_750_000);
  });

  it('runs default 75jt simulation and beats the flat scenario in months saved', () => {
    const res = runQuickSimulation(QUICK_SIM_DEFAULTS);
    expect(res.points).toHaveLength(QUICK_SIM_DEFAULTS.months + 1);
    expect(res.accGoalMonth).not.toBeNull();
    expect(res.flatGoalMonth).not.toBeNull();
    expect(res.accGoalMonth!).toBeLessThan(res.flatGoalMonth!);
    expect(res.timeSavedLabel).toContain('Bulan Lebih Cepat');
  });

  it('formats ETA relative to December 2026 and handles null as > 10 years', () => {
    expect(getQuickSimEtaText(null)).toBe('Belum tercapai dalam 10 thn');
    expect(getQuickSimEtaText(1)).toBe('Tercapai bln ke-1 (Jan 2027)');
    expect(getQuickSimEtaText(12)).toBe('Tercapai bln ke-12 (Des 2027)');
  });

  it('parses and clamps URL search params safely with fallback to defaults', () => {
    const parsed = parseQuickSimSearchParams(
      '?target=90000000&sideIncome=2500000&rate=20&months=bad&unknown=123'
    );
    expect(parsed.target).toBe(90_000_000);
    expect(parsed.sideIncome).toBe(2_500_000);
    expect(parsed.rate).toBe(10); // clamped to max 10
    expect(parsed.months).toBe(QUICK_SIM_DEFAULTS.months); // invalid string falls back
    expect(parsed.base).toBe(QUICK_SIM_DEFAULTS.base);
  });
});
