import { AppMetricsGroupBy } from "./types";

/** First day the app metrics exist for (the mobile registrations report starts here). */
export const REPORT_START_DATE = "2025-09-22";

export type PeriodPreset = "7d" | "30d" | "90d" | "thisMonth" | "lastMonth" | "all" | "custom";

export type DateRange = { start: string; end: string };

export const PERIOD_PRESETS: { value: Exclude<PeriodPreset, "custom">; label: string }[] = [
  { value: "7d", label: "7 дней" },
  { value: "30d", label: "30 дней" },
  { value: "90d", label: "90 дней" },
  { value: "thisMonth", label: "Этот месяц" },
  { value: "lastMonth", label: "Прошлый месяц" },
  { value: "all", label: "Всё время" },
];

const DAY_MS = 86_400_000;

function toUtc(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function fromUtc(ms: number): string {
  const date = new Date(ms);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export function addDays(iso: string, days: number): string {
  return fromUtc(toUtc(iso) + days * DAY_MS);
}

/** Number of calendar days in the inclusive range. */
export function countDays(start: string, end: string): number {
  return Math.round((toUtc(end) - toUtc(start)) / DAY_MS) + 1;
}

export function presetRange(preset: Exclude<PeriodPreset, "custom">, today: string): DateRange {
  const [year, month] = today.split("-").map(Number);
  const monthStart = `${year}-${String(month).padStart(2, "0")}-01`;
  switch (preset) {
    case "7d":
      return { start: addDays(today, -6), end: today };
    case "30d":
      return { start: addDays(today, -29), end: today };
    case "90d":
      return { start: addDays(today, -89), end: today };
    case "thisMonth":
      return { start: monthStart, end: today };
    case "lastMonth": {
      const lastDay = addDays(monthStart, -1);
      return { start: `${lastDay.slice(0, 8)}01`, end: lastDay };
    }
    case "all":
      return { start: REPORT_START_DATE, end: today };
  }
}

/** The preset whose range equals the given one, or "custom". */
export function detectPreset(range: DateRange, today: string): PeriodPreset {
  const match = PERIOD_PRESETS.find((item) => {
    const candidate = presetRange(item.value, today);
    return candidate.start === range.start && candidate.end === range.end;
  });
  return match ? match.value : "custom";
}

/** Daily bars up to ~6 weeks, weekly up to ~7 months, monthly beyond. */
export function suggestGroupBy(range: DateRange): AppMetricsGroupBy {
  const days = countDays(range.start, range.end);
  if (days <= 45) return "day";
  if (days <= 200) return "week";
  return "month";
}

/** The period of the same length that ends the day before this one starts. */
export function previousRange(range: DateRange): DateRange {
  const days = countDays(range.start, range.end);
  return { start: addDays(range.start, -days), end: addDays(range.start, -1) };
}

export function clampRange(range: DateRange, min: string, max: string): DateRange {
  const start = range.start < min ? min : range.start > max ? max : range.start;
  const end = range.end > max ? max : range.end < min ? min : range.end;
  return { start, end: end < start ? start : end };
}

/** First day of the month the date is in. */
export function monthStartOf(iso: string): string {
  return `${iso.slice(0, 8)}01`;
}

/** First day of the month that is `count` months after (or before, when negative) the month of `iso`. */
export function addMonths(iso: string, count: number): string {
  const [year, month] = iso.split("-").map(Number);
  return fromUtc(Date.UTC(year, month - 1 + count, 1));
}

export function daysInMonthOf(iso: string): number {
  const [year, month] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** 0 for Monday … 6 for Sunday. */
export function weekdayMondayFirst(iso: string): number {
  return (new Date(toUtc(iso)).getUTCDay() + 6) % 7;
}
