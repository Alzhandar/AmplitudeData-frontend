import { AppMetricsGroupBy, StoreStatsCoverage, StoreStatsRow } from "./types";

export type StoreMetricKey = "downloads" | "redownloads" | "deletions";

export type StoreMetricMeta = {
  key: StoreMetricKey;
  label: string;
  color: string;
  hiddenByDefault?: boolean;
  hint: string;
};

/** Blue, green and orange slots of the shared chart palette; every series also has a legend, a tooltip and a table. */
export const STORE_METRICS: StoreMetricMeta[] = [
  { key: "downloads", label: "Скачивания", color: "#257de0", hint: "Первые скачивания приложения: человек впервые установил его из магазина" },
  { key: "deletions", label: "Удаления", color: "#f47230", hint: "Удаления приложения; магазин считает только пользователей, которые разрешили делиться данными об использовании" },
  { key: "redownloads", label: "Повторные скачивания", color: "#008a17", hiddenByDefault: true, hint: "Переустановки и восстановления приложения на уже знакомом устройстве" },
];

export const STORE_METRIC_KEYS: StoreMetricKey[] = STORE_METRICS.map((metric) => metric.key);

export const DEFAULT_HIDDEN_STORE_METRICS: StoreMetricKey[] = STORE_METRICS.filter((metric) => metric.hiddenByDefault).map((metric) => metric.key);

/** Rows from the first period that has any store figure: before that the stores have no data at all. */
export function trimLeadingEmpty(rows: StoreStatsRow[]): StoreStatsRow[] {
  const first = rows.findIndex((row) => STORE_METRIC_KEYS.some((key) => row.app_store[key] !== null));
  return first < 0 ? [] : rows.slice(first);
}

/** The deletions report starts inside this period, so its deletions cover only part of it. */
export function deletionsPartial(row: StoreStatsRow, coverage: StoreStatsCoverage | undefined): boolean {
  const from = coverage?.deletions_from ?? null;
  return from !== null && row.app_store.deletions !== null && row.period_start < from && row.period_end >= from;
}

export const STORE_GROUP_TITLES: Record<AppMetricsGroupBy, string> = { day: "по дням", week: "по неделям", month: "по месяцам" };
