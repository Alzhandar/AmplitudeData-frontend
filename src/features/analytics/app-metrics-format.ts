import { AppMetricsGroupBy } from "./types";

const MONTHS = [
  "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
];

const WEEKDAYS = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];
const SHORT_MONTHS = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

const CURRENCY_LABELS: Record<string, string> = { KZT: "₸", UZS: "сум" };

type IsoParts = { year: number; month: number; day: number };

function parseIso(iso: string): IsoParts {
  const [year, month, day] = iso.split("-").map(Number);
  return { year, month, day };
}

const pad = (value: number) => String(value).padStart(2, "0");

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString("ru-RU");
}

export function currencyLabel(currency: string): string {
  return CURRENCY_LABELS[currency] ?? currency;
}

export function formatMoney(value: number, currency: string): string {
  return `${formatNumber(value)} ${currencyLabel(currency)}`.trim();
}

export function formatPercent(part: number, total: number): string {
  if (total <= 0) return "—";
  const percent = (part / total) * 100;
  return `${percent.toFixed(percent >= 10 ? 0 : 1).replace(".", ",")}%`;
}

function weekday(parts: IsoParts): string {
  return WEEKDAYS[new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay()];
}

/** Подпись периода: день «пн, 28.09», неделя «28.09 – 04.10» (год отдельно), месяц «Ноябрь». */
export function formatPeriod(start: string, end: string, groupBy: AppMetricsGroupBy): { main: string; year: string } {
  const s = parseIso(start);
  if (groupBy === "day") {
    return { main: `${weekday(s)}, ${pad(s.day)}.${pad(s.month)}`, year: String(s.year) };
  }
  if (groupBy === "month") {
    return { main: MONTHS[s.month - 1], year: String(s.year) };
  }
  const e = parseIso(end);
  return {
    main: `${pad(s.day)}.${pad(s.month)} – ${pad(e.day)}.${pad(e.month)}`,
    year: s.year === e.year ? String(s.year) : `${s.year}–${e.year}`,
  };
}

/** Короткая подпись на оси графика: «25.11», «ноя 2026». */
export function formatAxisLabel(start: string, groupBy: AppMetricsGroupBy): string {
  const s = parseIso(start);
  if (groupBy === "month") return `${SHORT_MONTHS[s.month - 1]} ${s.year}`;
  return `${pad(s.day)}.${pad(s.month)}`;
}

/** «Декабрь 2026» */
export function formatMonthTitle(iso: string): string {
  const { year, month } = parseIso(iso);
  return `${MONTHS[month - 1]} ${year}`;
}

/** «09.11 – 08.12.2026», or with both years when the range crosses a year. */
export function formatRangeShort(start: string, end: string): string {
  const s = parseIso(start);
  const e = parseIso(end);
  const from = s.year === e.year ? `${pad(s.day)}.${pad(s.month)}` : formatFullDate(start);
  return `${from} – ${formatFullDate(end)}`;
}

/** «25.11.2026» */
export function formatFullDate(iso: string): string {
  const { year, month, day } = parseIso(iso);
  return `${pad(day)}.${pad(month)}.${year}`;
}

/** Процентное изменение «+12%»; null, если сравнивать не с чем. */
export function formatDelta(current: number, previous: number): string | null {
  if (previous <= 0) return null;
  const change = ((current - previous) / previous) * 100;
  const rounded = Math.abs(change) >= 10 ? Math.round(change) : Math.round(change * 10) / 10;
  const text = String(rounded).replace(".", ",");
  return `${rounded > 0 ? "+" : ""}${text}%`;
}

export function formatPeriodPlain(start: string, end: string, groupBy: AppMetricsGroupBy): string {
  const { main, year } = formatPeriod(start, end, groupBy);
  return `${main} ${year}`;
}

/** «25 нояб., 13:51» — из ISO-даты со временем. */
export function formatShortDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** «24.11» — из ISO-даты без времени. */
export function formatShortDate(iso: string): string {
  const { month, day } = parseIso(iso);
  return `${pad(day)}.${pad(month)}`;
}

function escapeCsv(value: string | number): string {
  const text = String(value);
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV для Excel с русскими настройками: разделитель «;», BOM для кириллицы. */
export function downloadCsv(filename: string, rows: (string | number)[][]): void {
  const body = rows.map((row) => row.map(escapeCsv).join(";")).join("\r\n");
  const blob = new Blob([`﻿${body}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
