import { apiClient } from "@/features/common/api-client";
import {
  AppMetricsCoupons,
  AppMetricsQuery,
  AppMetricsRegistrations,
  AppMetricsTickets,
  DailyActivityItem,
  PresenceStats,
} from "./types";

export type VisitSearchByPhonesRequest = {
  start_date: string;
  end_date: string;
  phones: string[];
};

export const analyticsApi = {
  getDailyActivity(date: string, signal?: AbortSignal): Promise<DailyActivityItem[]> {
    return apiClient.get<DailyActivityItem[]>(
      "/amplitude/today-mobile-activity/",
      { date },
      signal,
    );
  },

  getPresenceStats(startDate: string, endDate: string, windowHours: number, signal?: AbortSignal): Promise<PresenceStats> {
    return apiClient.get<PresenceStats>(
      "/amplitude/location-presence-stats/",
      { start_date: startDate, end_date: endDate, window_hours: windowHours },
      signal,
    );
  },

  visitSearchByPhones(payload: VisitSearchByPhonesRequest, signal?: AbortSignal): Promise<DailyActivityItem[]> {
    return apiClient.post<VisitSearchByPhonesRequest, DailyActivityItem[]>(
      "/amplitude/visit-search-by-date-phones/",
      payload,
      signal,
    );
  },

  getAppMetricsRegistrations(query: AppMetricsQuery, refresh = false, signal?: AbortSignal): Promise<AppMetricsRegistrations> {
    return apiClient.get<AppMetricsRegistrations>(
      "/amplitude/app-metrics/registrations/",
      appMetricsParams(query, refresh),
      signal,
    );
  },

  getAppMetricsTickets(query: AppMetricsQuery, refresh = false, signal?: AbortSignal): Promise<AppMetricsTickets> {
    return apiClient.get<AppMetricsTickets>(
      "/amplitude/app-metrics/tickets/",
      appMetricsParams(query, refresh),
      signal,
    );
  },

  getAppMetricsCoupons(query: AppMetricsQuery, refresh = false, signal?: AbortSignal): Promise<AppMetricsCoupons> {
    return apiClient.get<AppMetricsCoupons>(
      "/amplitude/app-metrics/coupons/",
      appMetricsParams(query, refresh),
      signal,
    );
  },
};

function appMetricsParams(query: AppMetricsQuery, refresh: boolean): Record<string, string | number> {
  return {
    group_by: query.groupBy,
    start_date: query.startDate,
    end_date: query.endDate,
    ...(refresh ? { refresh: 1 } : {}),
  };
}
