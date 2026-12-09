import { AppMetricsGroupBy, StoreKey, StoreSelection, StoreStatsByStore, StoreStatsCell, StoreStatsCoverage, StoreStatsRow } from "./types";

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
  {
    key: "downloads",
    label: "Скачивания",
    color: "#257de0",
    hint: "Скачивания приложения: App Store — первые скачивания, Google Play — установки на устройства за день",
  },
  {
    key: "deletions",
    label: "Удаления",
    color: "#f47230",
    hint: "Удаления приложения; App Store считает только пользователей, которые разрешили делиться данными об использовании",
  },
  {
    key: "redownloads",
    label: "Повторные скачивания",
    color: "#008a17",
    hiddenByDefault: true,
    hint: "Переустановки и восстановления приложения на уже знакомом устройстве (есть только у App Store)",
  },
];

export const STORE_METRIC_KEYS: StoreMetricKey[] = STORE_METRICS.map((metric) => metric.key);

export const DEFAULT_HIDDEN_STORE_METRICS: StoreMetricKey[] = STORE_METRICS.filter((metric) => metric.hiddenByDefault).map((metric) => metric.key);

export const STORE_OPTIONS: { value: StoreSelection; label: string }[] = [
  { value: "all", label: "Все магазины" },
  { value: "app_store", label: "App Store" },
  { value: "google_play", label: "Google Play" },
];

export const STORE_TITLES: Record<StoreSelection, string> = { all: "Все магазины", app_store: "App Store", google_play: "Google Play" };

const STORE_KEYS: StoreKey[] = ["app_store", "google_play"];

/** Google Play does not report redownloads, so that metric exists only for the other selections. */
export function metricsFor(store: StoreSelection): StoreMetricMeta[] {
  return store === "google_play" ? STORE_METRICS.filter((metric) => metric.key !== "redownloads") : STORE_METRICS;
}

const EMPTY_CELL: StoreStatsCell = { downloads: null, redownloads: null, deletions: null };

function sumFigures(cells: StoreStatsCell[]): StoreStatsCell {
  const sum = (key: StoreMetricKey): number | null => {
    const known = cells.map((cell) => cell[key]).filter((value): value is number => value !== null);
    return known.length === 0 ? null : known.reduce((total, value) => total + value, 0);
  };
  return { downloads: sum("downloads"), redownloads: sum("redownloads"), deletions: sum("deletions") };
}

/** The figures of the chosen store, or of both stores added together; a figure stays null while no store has it. */
export function pickCell(source: StoreStatsByStore<StoreStatsCell>, store: StoreSelection): StoreStatsCell {
  if (store === "all") return sumFigures(STORE_KEYS.map((key) => source[key] ?? EMPTY_CELL));
  return source[store] ?? EMPTY_CELL;
}

/** Rows from the first period that has any figure of the chosen store(s): before that there is no data at all. */
export function trimLeadingEmpty(rows: StoreStatsRow[], store: StoreSelection): StoreStatsRow[] {
  const stores = store === "all" ? STORE_KEYS : [store];
  const first = rows.findIndex((row) => stores.some((key) => STORE_METRIC_KEYS.some((metric) => row[key]?.[metric] != null)));
  return first < 0 ? [] : rows.slice(first);
}

/** A store's deletions report starts inside this period, so its deletions cover only part of it. */
export function deletionsPartial(row: StoreStatsRow, coverage: StoreStatsByStore<StoreStatsCoverage> | undefined, store: StoreSelection): boolean {
  const stores = store === "all" ? STORE_KEYS : [store];
  return stores.some((key) => {
    const from = coverage?.[key]?.deletions_from ?? null;
    return from !== null && row[key]?.deletions != null && row.period_start < from && row.period_end >= from;
  });
}

/** The day up to which the chosen stores have downloads; for both stores it is the earlier of the two days. */
export function downloadsThrough(coverage: StoreStatsByStore<StoreStatsCoverage> | undefined, store: StoreSelection): string | null {
  const stores = store === "all" ? STORE_KEYS : [store];
  const days = stores.map((key) => coverage?.[key]?.downloads_through ?? null).filter((day): day is string => day !== null);
  return days.length === 0 ? null : days.reduce((earliest, day) => (day < earliest ? day : earliest));
}

export const STORE_GROUP_TITLES: Record<AppMetricsGroupBy, string> = { day: "по дням", week: "по неделям", month: "по месяцам" };
