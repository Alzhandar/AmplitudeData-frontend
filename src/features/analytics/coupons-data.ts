import { AnalyticsCountry, AppMetricsCoupons, CouponCell, CouponSale, CouponSaleStats } from "./types";

export type CouponPoint = {
  start: string;
  end: string;
  inProgress: boolean;
  partial: boolean;
  created: number;
  used: number;
  /** Created / used per selected group, only for groups that have something in this period. */
  byGroup: Record<string, CouponCell>;
};

export const EMPTY_STATS: CouponSaleStats = {
  created: 0,
  used: 0,
  used_from_created: 0,
  active: 0,
  free: 0,
  expired: 0,
  used_undated: 0,
};

const STAT_KEYS = Object.keys(EMPTY_STATS) as (keyof CouponSaleStats)[];

export function addStats(a: CouponSaleStats, b: CouponSaleStats): CouponSaleStats {
  const sum = { ...EMPTY_STATS };
  STAT_KEYS.forEach((key) => {
    sum[key] = a[key] + b[key];
  });
  return sum;
}

export function sumStats(items: CouponSaleStats[]): CouponSaleStats {
  return items.reduce(addStats, EMPTY_STATS);
}

function countries(country: AnalyticsCountry): ("kz" | "uz")[] {
  return country === "all" ? ["kz", "uz"] : [country];
}

export function saleStats(data: AppMetricsCoupons, country: AnalyticsCountry): Record<string, CouponSaleStats> {
  const result: Record<string, CouponSaleStats> = {};
  data.sales.forEach((sale) => {
    result[String(sale.id)] = sumStats(countries(country).map((code) => data.sale_stats[code][String(sale.id)] ?? EMPTY_STATS));
  });
  return result;
}

export function salesOfGroups(data: AppMetricsCoupons, selected: ReadonlySet<string>): CouponSale[] {
  return data.sales.filter((sale) => selected.has(sale.group));
}

export function buildCouponPoints(data: AppMetricsCoupons | null, country: AnalyticsCountry, selected: ReadonlySet<string>): CouponPoint[] {
  if (!data) return [];
  return data.rows.map((row) => {
    const byGroup: Record<string, CouponCell> = {};
    let created = 0;
    let used = 0;
    data.groups.forEach((group) => {
      if (!selected.has(group.key)) return;
      const cell = countries(country).reduce<CouponCell>(
        (acc, code) => {
          const part = row[code][group.key];
          return part ? { created: acc.created + part.created, used: acc.used + part.used } : acc;
        },
        { created: 0, used: 0 },
      );
      created += cell.created;
      used += cell.used;
      if (cell.created > 0 || cell.used > 0) byGroup[group.key] = cell;
    });
    return {
      start: row.period_start,
      end: row.period_end,
      inProgress: row.in_progress,
      partial: row.partial,
      created,
      used,
      byGroup,
    };
  });
}

export function cumulativeValues(values: number[]): number[] {
  let sum = 0;
  return values.map((value) => (sum += value));
}
