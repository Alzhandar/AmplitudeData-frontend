import { AppMetricsGroupBy, StoreKey, StoreSelection, StoreStatsByStore, StoreStatsCell, StoreStatsCoverage, StoreStatsRow } from "./types";

/**
 * What the page shows. `total` is the downloads plus the repeat downloads on top of them: for App Store the
 * «Все загрузки» of App Store Connect, for Google Play all install events of the day (the new devices plus the
 * reinstalls).
 */
export type StoreMetricKey = "downloads" | "total" | "deletions";

export type StoreFigures = Record<StoreMetricKey, number | null>;

/** The figures as the backend sends them. */
type StoreRawKey = "downloads" | "redownloads" | "deletions";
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
    label: "Новые скачивания",
    color: "#257de0",
    hint: "Новые скачивания приложения: App Store — первые скачивания, Google Play — установки на устройства за день",
  },
  {
    key: "total",
    label: "Общие скачивания",
    color: "#008a17",
    hint: "Первые и повторные загрузки вместе: App Store — «Все загрузки» в App Store Connect, Google Play — все события установки («Install events»)",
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

/**
 * The total (first-time plus repeat downloads) is shown for each store on its own. Apple counts repeat downloads by
 * Apple ID and Google by device, so the two totals are alike but not identical and both-stores shows downloads and
 * deletions only.
 */
export function metricsFor(store: StoreSelection): StoreMetricMeta[] {
  return store === "all" ? STORE_METRICS.filter((metric) => metric.key !== "total") : STORE_METRICS;
}

export const EMPTY_STORE_CELL: StoreStatsCell = { downloads: null, redownloads: null, total: null, deletions: null };

function sumKnown(values: (number | null | undefined)[]): number | null {
  const known = values.filter((value): value is number => value !== null && value !== undefined);
  return known.length === 0 ? null : known.reduce((total, value) => total + value, 0);
}

/**
 * The figures of the chosen store, or of both stores added together; a figure stays null while no store has it.
 * Both stores together have no total: the stores count repeat downloads differently (see metricsFor).
 */
export function pickCell(source: StoreStatsByStore<StoreStatsCell>, store: StoreSelection): StoreFigures {
  if (store !== "all") {
    const cell = source[store] ?? EMPTY_STORE_CELL;
    return { downloads: cell.downloads, total: cell.total ?? null, deletions: cell.deletions };
  }
  const cells = STORE_KEYS.map((key) => source[key] ?? EMPTY_STORE_CELL);
  return {
    downloads: sumKnown(cells.map((cell) => cell.downloads)),
    total: null,
    deletions: sumKnown(cells.map((cell) => cell.deletions)),
  };
}

/** Rows from the first period that has any figure of the chosen store(s): before that there is no data at all. */
export function trimLeadingEmpty(rows: StoreStatsRow[], store: StoreSelection): StoreStatsRow[] {
  const stores = store === "all" ? STORE_KEYS : [store];
  const first = rows.findIndex((row) => stores.some((key) => STORE_RAW_KEYS.some((metric) => row[key]?.[metric] != null)));
  return first < 0 ? [] : rows.slice(first);
}

/** A period (or the whole range) and the figures summed over it. */
export type StoreSpan = StoreStatsByStore<StoreStatsCell> & { period_start: string; period_end: string };

/** Figures that a store reports only from some day on, so a period holding that day is counted for part of its days. */
export type CoveredFigure = "total" | "deletions";

/**
 * True when the figure of the chosen store(s) covers only part of the span: the store's report starts inside it
 * (deletions and total) or, for the total, the report has not caught up with the downloads yet at its end.
 */
export function figurePartial(figure: CoveredFigure, span: StoreSpan, coverage: StoreStatsByStore<StoreStatsCoverage> | undefined, store: StoreSelection): boolean {
  // A dash is not a partial figure: both stores together show none while one of them does not know it.
  if (pickCell(span, store)[figure] === null) return false;
  const stores = store === "all" ? STORE_KEYS : [store];
  return stores.some((key) => {
    if (span[key]?.[figure] == null) return false;
    const info = coverage?.[key];
    const from = (figure === "total" ? info?.total_from : info?.deletions_from) ?? null;
    if (from !== null && span.period_start < from && span.period_end >= from) return true;
    if (figure !== "total") return false;
    const through = info?.total_through ?? null;
    const downloadsEnd = info?.downloads_through ?? null;
    if (through === null || downloadsEnd === null) return false;
    return through < (span.period_end < downloadsEnd ? span.period_end : downloadsEnd);
  });
}

/** The first day from which the chosen stores report the figure; for both stores it is the later of the two days. */
export function figureFrom(figure: CoveredFigure, coverage: StoreStatsByStore<StoreStatsCoverage> | undefined, store: StoreSelection): string | null {
  const stores = store === "all" ? STORE_KEYS : [store];
  const days = stores
    .map((key) => (figure === "total" ? coverage?.[key]?.total_from : coverage?.[key]?.deletions_from) ?? null)
    .filter((day): day is string => day !== null);
  return days.length === 0 ? null : days.reduce((latest, day) => (day > latest ? day : latest));
}

/** The day up to which the chosen stores have downloads; for both stores it is the earlier of the two days. */
export function downloadsThrough(coverage: StoreStatsByStore<StoreStatsCoverage> | undefined, store: StoreSelection): string | null {
  const stores = store === "all" ? STORE_KEYS : [store];
  const days = stores.map((key) => coverage?.[key]?.downloads_through ?? null).filter((day): day is string => day !== null);
  return days.length === 0 ? null : days.reduce((earliest, day) => (day < earliest ? day : earliest));
}

export const STORE_GROUP_TITLES: Record<AppMetricsGroupBy, string> = { day: "по дням", week: "по неделям", month: "по месяцам" };
