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

export type MobileRegistrationsStats = {
  registrations: number;
  total_users: number;
  date_from: string;
  date_to: string;
  source: string;
  cached: boolean;
};

export type AppMetricsGroupBy = "week" | "month";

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
  kz: AppMetricsRegistrationCell;
  uz: AppMetricsRegistrationCell;
};

export type AppMetricsRegistrations = {
  group_by: AppMetricsGroupBy;
  rows: AppMetricsRegistrationRow[];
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
  kz: AppMetricsTicketCell;
  uz: AppMetricsTicketCell;
};

export type AppMetricsTickets = {
  group_by: AppMetricsGroupBy;
  rows: AppMetricsTicketRow[];
  currencies: { kz: string; uz: string };
  generated_at: string;
};
