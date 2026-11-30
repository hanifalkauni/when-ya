const MS_PER_DAY = 86_400_000;
const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function toUtcMidnight(input: Date | string): Date {
  if (typeof input === 'string') {
    return parseIsoDate(input);
  }
  return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
}

export function parseIsoDate(iso: string): Date {
  const datePart = iso.slice(0, 10);
  const parts = datePart.split('-').map((p) => Number.parseInt(p, 10));
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];

  if (!year || !month || !day || Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid ISO date: ${iso}`);
    }
    return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
  }

  return new Date(Date.UTC(year, month - 1, day));
}

export function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysInMonthUtc(date: Date): number {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
}

export function addMonthsUtc(date: Date, months: number): Date {
  const startYear = date.getUTCFullYear();
  const startMonth = date.getUTCMonth();
  const startDay = date.getUTCDate();

  const totalMonths = startMonth + months;
  const targetYear = startYear + Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;

  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(startDay, daysInTargetMonth);

  return new Date(Date.UTC(targetYear, targetMonth, clampedDay));
}

export function addDaysUtc(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

export function diffDaysUtc(later: Date | string, earlier: Date | string): number {
  const a = toUtcMidnight(later);
  const b = toUtcMidnight(earlier);
  return Math.round((a.getTime() - b.getTime()) / MS_PER_DAY);
}

export function monthsBetweenUtc(start: Date | string, end: Date | string): number {
  return diffDaysUtc(end, start) / 30.4375;
}

export function formatDisplayDate(input: Date | string): string {
  const date = toUtcMidnight(input);
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = MONTH_NAMES_SHORT[date.getUTCMonth()] ?? 'Jan';
  const year = date.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

export function formatShortMonthYear(input: Date | string): string {
  const date = toUtcMidnight(input);
  const month = MONTH_NAMES_SHORT[date.getUTCMonth()] ?? 'Jan';
  return `${month} ${date.getUTCFullYear()}`;
}

export function formatCountdown(targetIso: string | null, anchorDate: Date | string): string {
  if (!targetIso) return 'Paused / > 50 yrs';
  const totalDays = diffDaysUtc(targetIso, anchorDate);
  if (totalDays <= 0) return 'Achieved';

  const years = Math.floor(totalDays / 365);
  const remainingDaysAfterYears = totalDays % 365;
  const months = Math.floor(remainingDaysAfterYears / 30.4375);
  const days = Math.round(remainingDaysAfterYears - months * 30.4375);

  const parts: string[] = [];
  if (years > 0) parts.push(`${years} yr${years > 1 ? 's' : ''}`);
  if (months > 0) parts.push(`${months} mo${months > 1 ? 's' : ''}`);
  if (years === 0 && months === 0) {
    parts.push(`${Math.max(1, days)} day${days === 1 ? '' : 's'}`);
  }
  return `${parts.join(' ')} left`;
}

export function formatTimeSavedDelta(
  baselineDateIso: string | null,
  simulatedDateIso: string | null
): { daysSaved: number; label: string } {
  if (!baselineDateIso && !simulatedDateIso) {
    return { daysSaved: 0, label: 'Adjust levers to see timeline' };
  }
  if (!baselineDateIso && simulatedDateIso) {
    return {
      daysSaved: 9999,
      label: `Now reachable by ${formatDisplayDate(simulatedDateIso)}`,
    };
  }
  if (baselineDateIso && !simulatedDateIso) {
    return { daysSaved: -9999, label: 'Pushes timeline beyond 50 years' };
  }

  const daysSaved = diffDaysUtc(baselineDateIso!, simulatedDateIso!);
  if (daysSaved === 0) {
    return { daysSaved: 0, label: 'No change in completion date' };
  }

  const absDays = Math.abs(daysSaved);
  const months = Math.floor(absDays / 30.4375);
  const days = Math.round(absDays - months * 30.4375);

  const segments: string[] = [];
  if (months > 0) segments.push(`${months} mo${months > 1 ? 's' : ''}`);
  if (days > 0 && months < 12) segments.push(`${days} day${days > 1 ? 's' : ''}`);
  const durationText = segments.join(' ') || `${absDays} days`;

  if (daysSaved > 0) {
    return {
      daysSaved,
      label: `${durationText} faster — New Date: ${formatDisplayDate(simulatedDateIso!)}`,
    };
  }

  return {
    daysSaved,
    label: `${durationText} later — New Date: ${formatDisplayDate(simulatedDateIso!)}`,
  };
}
