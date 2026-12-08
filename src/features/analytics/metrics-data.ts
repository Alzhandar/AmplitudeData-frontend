import {
  AnalyticsCountry,
  AppMetricsRegistrationCell,
  AppMetricsRegistrations,
  AppMetricsTicketCell,
  AppMetricsTickets,
} from "./types";

export type MetricKey = "total" | "valid" | "returned" | "excluded" | "tickets" | "buyers" | "money";

export type ChartPoint = {
  start: string;
  end: string;
  inProgress: boolean;
  partial: boolean;
  values: Record<MetricKey, number>;
};

const EMPTY_REGISTRATION: AppMetricsRegistrationCell = { registrations: 0, excluded: 0, excluded_devices: 0, valid: 0, returned: 0 };
const EMPTY_TICKETS: AppMetricsTicketCell = { buyers: 0, tickets: 0, money: 0 };

export function pickRegistrationCell(
  source: { kz: AppMetricsRegistrationCell; uz: AppMetricsRegistrationCell },
  country: AnalyticsCountry,
): AppMetricsRegistrationCell {
  if (country !== "all") return source[country];
  const { kz, uz } = source;
  return {
    registrations: kz.registrations + uz.registrations,
    excluded: kz.excluded + uz.excluded,
    excluded_devices: kz.excluded_devices + uz.excluded_devices,
    valid: kz.valid + uz.valid,
    returned: kz.returned + uz.returned,
  };
}

/** For both countries money is left at 0: the currencies differ, so the two amounts are never added. */
export function pickTicketCell(
  source: { kz: AppMetricsTicketCell; uz: AppMetricsTicketCell },
  country: AnalyticsCountry,
): AppMetricsTicketCell {
  if (country !== "all") return source[country];
  return { buyers: source.kz.buyers + source.uz.buyers, tickets: source.kz.tickets + source.uz.tickets, money: 0 };
}

function emptyValues(): Record<MetricKey, number> {
  return { total: 0, valid: 0, returned: 0, excluded: 0, tickets: 0, buyers: 0, money: 0 };
}

/** Registrations and tickets of one period range as a single list of points, oldest first. */
export function buildPoints(
  registrations: AppMetricsRegistrations | null,
  tickets: AppMetricsTickets | null,
  country: AnalyticsCountry,
): ChartPoint[] {
  const byStart = new Map<string, ChartPoint>();

  const ensure = (start: string, end: string, inProgress: boolean, partial: boolean): ChartPoint => {
    let point = byStart.get(start);
    if (!point) {
      point = { start, end, inProgress, partial, values: emptyValues() };
      byStart.set(start, point);
    }
    return point;
  };

  registrations?.rows.forEach((row) => {
    const cell = pickRegistrationCell(row, country);
    const point = ensure(row.period_start, row.period_end, row.in_progress, row.partial);
    point.values.total = cell.registrations;
    point.values.valid = cell.valid;
    point.values.returned = cell.returned;
    point.values.excluded = cell.excluded;
  });

  tickets?.rows.forEach((row) => {
    const cell = pickTicketCell(row, country);
    const point = ensure(row.period_start, row.period_end, row.in_progress, row.partial);
    point.values.tickets = cell.tickets;
    point.values.buyers = cell.buyers;
    point.values.money = cell.money;
  });

  return [...byStart.values()].sort((a, b) => a.start.localeCompare(b.start));
}

/** Buyers are distinct per period, so a running total of them would count the same guest again and again. */
export function isAdditive(key: MetricKey): boolean {
  return key !== "buyers";
}

export const SMOOTHING_WINDOW = 7;

export function transformValues(values: number[], options: { cumulative: boolean; smooth: boolean }): number[] {
  if (options.cumulative) {
    let sum = 0;
    return values.map((value) => (sum += value));
  }
  if (options.smooth) {
    return values.map((_, index) => {
      const from = Math.max(0, index - SMOOTHING_WINDOW + 1);
      const window = values.slice(from, index + 1);
      return Math.round((window.reduce((acc, value) => acc + value, 0) / window.length) * 10) / 10;
    });
  }
  return values;
}

/** The previous range lined up under the current one by position (day 1 under day 1); missing positions stay null. */
export function alignPrevious(current: ChartPoint[], previous: ChartPoint[]): (ChartPoint | null)[] {
  return current.map((_, index) => previous[index] ?? null);
}

export function sumMetric(points: ChartPoint[], key: MetricKey): number {
  return points.reduce((acc, point) => acc + point.values[key], 0);
}

export { EMPTY_REGISTRATION, EMPTY_TICKETS };
