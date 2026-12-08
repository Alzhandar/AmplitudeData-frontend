export type DailyActivityItem = {
  date: string;
  user_id: string;
  device_id: string;
  phone_number: string | null;
  platform: string;
  device_brand: string;
  device_manufacturer: string;
  device_model: string;
  visits_count: number;
  visit_times: string[];
  first_seen: string;
  last_seen: string;
};

export type PresenceStats = {
  start_date: string;
  end_date: string;
  window_hours: number;
  unique_users_total: number;
  users_with_phone: number;
  users_without_phone: number;
  in_location_users: number;
  not_in_location_users: number;
  visit_records_total: number;
  matched_visit_records: number;
};

export type AppMetricsGroupBy = "day" | "week" | "month";

export type AnalyticsCountry = "kz" | "uz" | "all";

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

export type AppMetricsRegistrations = {
  group_by: AppMetricsGroupBy;
  start_date: string;
  end_date: string;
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

export type AppMetricsTickets = {
  group_by: AppMetricsGroupBy;
  start_date: string;
  end_date: string;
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
  created: number;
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
  created: number;
  used: number;
  used_from_created: number;
  active: number;
  free: number;
  expired: number;
  used_undated: number;
};

export type AppMetricsCoupons = {
  group_by: AppMetricsGroupBy;
  start_date: string;
  end_date: string;
  groups: CouponGroup[];
  sales: CouponSale[];
  rows: CouponRow[];
  sale_stats: { kz: Record<string, CouponSaleStats>; uz: Record<string, CouponSaleStats> };
  generated_at: string;
};

export type AppMetricsQuery = {
  groupBy: AppMetricsGroupBy;
  startDate: string;
  endDate: string;
};
