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

export type AnalyticsView = "overview" | "commerce" | "coupons" | "behavior";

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
};
