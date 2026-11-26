import { AppMetricsGroupBy } from "./types";

const MONTHS = [
  "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
];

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

export function formatMoney(value: number, currency: string): string {
  const label = CURRENCY_LABELS[currency] ?? currency;
  return `${formatNumber(value)} ${label}`.trim();
}

export function formatPercent(part: number, total: number): string {
  if (total <= 0) return "—";
  const percent = (part / total) * 100;
  return `${percent.toFixed(percent >= 10 ? 0 : 1).replace(".", ",")}%`;
}

/** Подпись периода: неделя «28.09 – 04.10» (год отдельно), месяц «Ноябрь». */
export function formatPeriod(start: string, end: string, groupBy: AppMetricsGroupBy): { main: string; year: string } {
  const s = parseIso(start);
  if (groupBy === "month") {
    return { main: MONTHS[s.month - 1], year: String(s.year) };
  }
  const e = parseIso(end);
  return {
    main: `${pad(s.day)}.${pad(s.month)} – ${pad(e.day)}.${pad(e.month)}`,
    year: s.year === e.year ? String(s.year) : `${s.year}–${e.year}`,
  };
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
