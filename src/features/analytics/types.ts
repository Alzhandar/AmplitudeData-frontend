export type PresenceStats = {
  start_date: string;
  end_date: string;
  window_hours: number;
  unique_users_total: number;
  activity_identities_total?: number;
  users_with_phone: number;
  identified_users_total?: number;
  users_without_phone: number;
  users_with_any_matched_event?: number;
  users_without_any_matched_event?: number;
  users_with_majority_matched_events?: number;
  in_location_users: number;
  not_in_location_users: number;
  visit_records_total: number;
  matched_visit_records: number;
  bigdata_visits_total?: number;
  matched_app_events?: number;
  app_events_total?: number;
  matching_rule?: "any_event_within_window" | string;
  source_through?: string | null;
  cached?: boolean;
  cached_at?: string;
  computed_at?: string;
  scope_country?: "all" | string;
};

export type AppMetricsGroupBy = "day" | "week" | "month";

export type AnalyticsCountry = "kz" | "uz" | "all";

type AppMetricsMetadata = {
  generated_at?: string;
  computed_at?: string;
  cached_at?: string;
  cached?: boolean;
  scope_country?: "kz_uz" | string;
};

export type AppMetricsRegistrationCell = {
  registrations: number;
  excluded: number;
  excluded_devices: number;
  valid: number;
  returned: number;
};

export type AppMetricsRegistrationRow = {
  period_start: string;
  period_end: string;
  in_progress: boolean;
  partial: boolean;
  kz: AppMetricsRegistrationCell;
  uz: AppMetricsRegistrationCell;
};

export type AppMetricsRegistrations = AppMetricsMetadata & {
  group_by: AppMetricsGroupBy;
  start_date: string;
  end_date: string;
  available_from?: string;
  rows: AppMetricsRegistrationRow[];
  totals: { kz: AppMetricsRegistrationCell; uz: AppMetricsRegistrationCell };
  registrations_synced_at: string | null;
  activity_through: string | null;
};

export type AppMetricsTicketCell = {
  buyers: number;
  tickets: number;
  money: number;
};

export type AppMetricsTicketRow = {
  period_start: string;
  period_end: string;
  in_progress: boolean;
  partial: boolean;
  kz: AppMetricsTicketCell;
  uz: AppMetricsTicketCell;
};

export type AppMetricsTickets = AppMetricsMetadata & {
  group_by: AppMetricsGroupBy;
  start_date: string;
  end_date: string;
  available_from?: string;
  rows: AppMetricsTicketRow[];
  totals: { kz: AppMetricsTicketCell; uz: AppMetricsTicketCell };
  currencies: { kz: string; uz: string };
  generated_at: string;
};

export type CouponGroup = {
  key: string;
  label: string;
  default_on: boolean;
};

export type CouponSale = {
  id: number;
  group: string;
  name: string;
};

export type CouponCell = {
  issued: number;
  used: number;
};

export type CouponRow = {
  period_start: string;
  period_end: string;
  in_progress: boolean;
  partial: boolean;
  kz: Record<string, CouponCell>;
  uz: Record<string, CouponCell>;
};

export type CouponSaleStats = {
  issued: number;
  used: number;
  used_from_issued: number;
  active: number;
  expired: number;
  used_undated: number;
};

export type AppMetricsCoupons = AppMetricsMetadata & {
  group_by: AppMetricsGroupBy;
  start_date: string;
  end_date: string;
  available_from?: string;
  groups: CouponGroup[];
  sales: CouponSale[];
  rows: CouponRow[];
  sale_stats: { kz: Record<string, CouponSaleStats>; uz: Record<string, CouponSaleStats> };
  generated_at: string;
};

export type AppEventItem = {
  name: string;
  label: string;
  count: number;
};

export type AppEvents = {
  start_date: string;
  end_date: string;
  available_from?: string;
  query: string;
  items: AppEventItem[];
  matched: number;
  counted?: number;
  limited?: boolean;
  ranking_basis?: "current_week_volume" | string;
  failed: number;
  generated_at: string;
};

/**
 * `new` - new guests and their second visit; `bonus` - guests who spend bonuses and their next spending visit;
 * `coupon` - guests who were issued a coupon and their next day in the park; `coupon_used` - the same guests and
 * their first use of a coupon; `app` - guests who come through the app.
 * Each of them holds only guests for whom it happened for the first time ever in the period; the `all` kind of it
 * (`all_guests` for the visits, `bonus_all`, `coupon_all`, `coupon_used_all`, `app_all`) holds every guest, new or not,
 * by the first time of the period.
 */
export type VisitCohortSegment =
  | "new"
  | "bonus"
  | "coupon"
  | "app"
  | "all_guests"
  | "bonus_all"
  | "coupon_all"
  | "app_all"
  | "coupon_used"
  | "coupon_used_all";

/** What the guests of one table cell spent after their first day: money (sold orders minus refunds, without bonuses) and bonuses. */
export type VisitCohortSpend = {
  money: number;
  bonus: number;
};

export type VisitCohort = {
  /** First day of the month of the guests' first visit (for `bonus`/`coupon`: the first visit with a write-off / a used coupon). */
  month: string;
  in_progress: boolean;
  /** Guests whose first (spending) visit was in this month. */
  users: number;
  /** Of them, guests who have come back at least once. */
  returned: number;
  /** Guests back within N days of the first visit, `null` until the whole cohort has had N days. */
  cumulative: Record<string, number | null>;
  /** Guests by the interval of the second (spending) visit, plus `not_returned`. */
  intervals: Record<string, number>;
  /**
   * What the guests of each cell spent after their first day: «within N days» cells over days 1..N, interval cells over
   * the days of the interval. `null` while the backend does not send it (an older BigData); a `null` cell is empty like
   * its guest count.
   */
  spend: {
    cumulative: Record<string, VisitCohortSpend | null>;
    intervals: Record<string, VisitCohortSpend>;
  } | null;
};

export type VisitCohortBucket = {
  key: string;
  label: string;
};

export type AppMetricsVisitCohorts = AppMetricsMetadata & {
  segment: VisitCohortSegment;
  start_date: string;
  cumulative_days: number[];
  buckets: VisitCohortBucket[];
  /** Currency of the money in each scope: tenge for Kazakhstan and both countries, sums for Uzbekistan. */
  currency: Record<AnalyticsCountry, string>;
  kz: VisitCohort[];
  uz: VisitCohort[];
  all: VisitCohort[];
  generated_at: string;
};

/** Store figures of one period; `null` while the store has not published that figure for any day of it. */
export type StoreStatsCell = {
  downloads: number | null;
  redownloads: number | null;
  /** First-time plus repeat downloads; `null` for days whose repeat downloads the store has not reported (Google: install events). */
  total: number | null;
  deletions: number | null;
};

export type StoreKey = "app_store" | "google_play";

/** What the downloads page shows: one store, or both stores added together. */
export type StoreSelection = "all" | StoreKey;

/** The Google Play part is optional so the page still works against a backend that has not been updated yet. */
export type StoreStatsByStore<T> = { app_store: T; google_play?: T };

export type StoreStatsRow = StoreStatsByStore<StoreStatsCell> & {
  period_start: string;
  period_end: string;
  in_progress: boolean;
  partial: boolean;
};

/** First and last day each store figure exists for, over all saved days (not only the requested range). */
export type StoreStatsCoverage = {
  downloads_from: string | null;
  downloads_through: string | null;
  total_from: string | null;
  total_through: string | null;
  deletions_from: string | null;
  deletions_through: string | null;
};

export type AppMetricsStoreStats = AppMetricsMetadata & {
  group_by: AppMetricsGroupBy;
  /** Missing in an answer of a backend that does not split the stores by country: those figures are all countries. */
  country?: AnalyticsCountry;
  start_date: string;
  end_date: string;
  rows: StoreStatsRow[];
  totals: StoreStatsByStore<StoreStatsCell>;
  coverage: StoreStatsByStore<StoreStatsCoverage>;
  stores_synced_at: string | null;
};

/** How people use the app's store page. `null` — the store gave no figure for the period (see store-page-data.ts for the figures a store never gives). */
export type StorePageFigures = {
  impressions: number | null;
  views: number | null;
  installs: number | null;
  conversion: number | null;
};

export type StorePageRow = Record<StoreKey, StorePageFigures> & {
  period_start: string;
  period_end: string;
  in_progress: boolean;
  partial: boolean;
};

export type StorePageCoverage = {
  impressions_from: string | null;
  impressions_through: string | null;
  views_from: string | null;
  views_through: string | null;
};

export type AppMetricsStorePage = AppMetricsMetadata & {
  group_by: AppMetricsGroupBy;
  country: AnalyticsCountry;
  start_date: string;
  end_date: string;
  rows: StorePageRow[];
  totals: Record<StoreKey, StorePageFigures>;
  coverage: Record<StoreKey, StorePageCoverage>;
  stores_synced_at: string | null;
};

export type StoreRating = {
  average: number;
  as_of: string;
  before_period: number | null;
  change: number | null;
};

export type StoreCrashVersion = {
  version: string;
  crashes: number;
  /** Google only: the app stopped responding. Apple does not report it. */
  anrs: number | null;
  first_date: string;
  last_date: string;
};

export type AppMetricsStoreQuality = AppMetricsMetadata & {
  country: AnalyticsCountry;
  start_date: string;
  end_date: string;
  ratings: Record<StoreKey, StoreRating | null>;
  crashes: Record<StoreKey, StoreCrashVersion[]>;
  crashes_through: Record<StoreKey, string | null>;
  stores_synced_at: string | null;
};

export type StoreReview = {
  store: StoreKey;
  rating: number;
  title: string;
  body: string;
  /** Apple: three-letter country code of the store («KAZ»); Google does not tell the country. */
  territory: string;
  app_version: string;
  created_at: string;
  reply_body: string;
  replied_at: string | null;
};

export type StoreReviewsQuery = {
  startDate: string;
  endDate: string;
  store: StoreSelection;
  /** 1–5, or null for any. */
  rating: number | null;
  limit: number;
};

export type AppMetricsStoreReviews = {
  start_date: string;
  end_date: string;
  store: StoreSelection;
  rating: number | null;
  /** All reviews of the period in the chosen store(s), whatever the rating filter. */
  total: number;
  average: number | null;
  by_rating: Record<"1" | "2" | "3" | "4" | "5", number>;
  /** How many reviews match the rating filter; `reviews` holds the newest `limit` of them. */
  matching: number;
  reviews: StoreReview[];
  synced_at: string | null;
};

export type AnalyticsView = "overview" | "commerce" | "downloads" | "coupons" | "cohorts" | "behavior";

export type AppEventsQuery = {
  startDate: string;
  endDate: string;
  query: string;
  limit: number;
};

export type AppMetricsQuery = {
  groupBy: AppMetricsGroupBy;
  startDate: string;
  endDate: string;
  /** Only the downloads tab uses it: the country of the store the app was downloaded from. */
  country?: AnalyticsCountry;
};
