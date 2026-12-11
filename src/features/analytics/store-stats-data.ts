import { AppMetricsGroupBy, StoreKey, StoreSelection, StoreStatsByStore, StoreStatsCell, StoreStatsCoverage, StoreStatsRow } from "./types";

/**
 * What the page shows. `total` is the downloads plus the repeat downloads Apple reports on top of them, so it is
 * the whole App Store figure; Google Play sends one figure only, so there its total equals the downloads.
 */
export type StoreMetricKey = "downloads" | "total" | "deletions";

export type StoreFigures = Record<StoreMetricKey, number | null>;

/** The figures as the backend sends them. */
type StoreRawKey = keyof StoreStatsCell;
const STORE_RAW_KEYS: StoreRawKey[] = ["downloads", "redownloads", "deletions"];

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
    key: "total",
    label: "Общие скачивания",
    color: "#008a17",
    hint: "Все скачивания вместе: первые и повторные (переустановки и восстановления на уже знакомом устройстве). Повторные есть только у App Store",
  },
  {
    key: "deletions",
    label: "Удаления",
    color: "#f47230",
    hint: "Удаления приложения; App Store считает только пользователей, которые разрешили делиться данными об использовании",
  },
];

export const DEFAULT_HIDDEN_STORE_METRICS: StoreMetricKey[] = STORE_METRICS.filter((metric) => metric.hiddenByDefault).map((metric) => metric.key);

export const STORE_OPTIONS: { value: StoreSelection; label: string }[] = [
  { value: "all", label: "Все магазины" },
  { value: "app_store", label: "App Store" },
  { value: "google_play", label: "Google Play" },
];

export const STORE_TITLES: Record<StoreSelection, string> = { all: "Все магазины", app_store: "App Store", google_play: "Google Play" };

const STORE_KEYS: StoreKey[] = ["app_store", "google_play"];

/** Google Play has no repeat downloads, so its total would repeat the downloads: that metric is for the other selections. */
export function metricsFor(store: StoreSelection): StoreMetricMeta[] {
  return store === "google_play" ? STORE_METRICS.filter((metric) => metric.key !== "total") : STORE_METRICS;
}

const EMPTY_CELL: StoreStatsCell = { downloads: null, redownloads: null, deletions: null };

function sumFigures(cells: StoreStatsCell[]): StoreStatsCell {
  const sum = (key: StoreRawKey): number | null => {
    const known = cells.map((cell) => cell[key]).filter((value): value is number => value !== null);
    return known.length === 0 ? null : known.reduce((total, value) => total + value, 0);
  };
  return { downloads: sum("downloads"), redownloads: sum("redownloads"), deletions: sum("deletions") };
}

/** The figures of the chosen store, or of both stores added together; a figure stays null while no store has it. */
export function pickCell(source: StoreStatsByStore<StoreStatsCell>, store: StoreSelection): StoreFigures {
  const cell = store === "all" ? sumFigures(STORE_KEYS.map((key) => source[key] ?? EMPTY_CELL)) : source[store] ?? EMPTY_CELL;
  return { downloads: cell.downloads, total: cell.downloads === null ? null : cell.downloads + (cell.redownloads ?? 0), deletions: cell.deletions };
}

/** Rows from the first period that has any figure of the chosen store(s): before that there is no data at all. */
export function trimLeadingEmpty(rows: StoreStatsRow[], store: StoreSelection): StoreStatsRow[] {
  const stores = store === "all" ? STORE_KEYS : [store];
  const first = rows.findIndex((row) => stores.some((key) => STORE_RAW_KEYS.some((metric) => row[key]?.[metric] != null)));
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
