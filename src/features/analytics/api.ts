import { apiClient } from "@/features/common/api-client";
import {
  AppEvents,
  AppEventsQuery,
  AppMetricsCoupons,
  AppMetricsVisitCohorts,
  VisitCohortSegment,
  AppMetricsQuery,
  AppMetricsRegistrations,
  AppMetricsStoreStats,
  AppMetricsTickets,
  PresenceStats,
} from "./types";

export const analyticsApi = {
  getPresenceStats(startDate: string, endDate: string, windowHours: number, signal?: AbortSignal): Promise<PresenceStats> {
    return apiClient.get<PresenceStats>(
      "/amplitude/location-presence-stats/",
      { start_date: startDate, end_date: endDate, window_hours: windowHours },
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

  getAppMetricsStoreStats(query: AppMetricsQuery, refresh = false, signal?: AbortSignal): Promise<AppMetricsStoreStats> {
    return apiClient.get<AppMetricsStoreStats>(
      "/amplitude/app-metrics/store-stats/",
      { ...appMetricsParams(query, refresh), country: query.country ?? "all" },
      signal,
    );
  },

  getAppEvents(query: AppEventsQuery, refresh = false, signal?: AbortSignal): Promise<AppEvents> {
    return apiClient.get<AppEvents>(
      "/amplitude/app-metrics/events/",
      {
        start_date: query.startDate,
        end_date: query.endDate,
        q: query.query,
        limit: query.limit,
        ...(refresh ? { refresh: 1 } : {}),
      },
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

  getVisitCohorts(segment: VisitCohortSegment, refresh = false, signal?: AbortSignal): Promise<AppMetricsVisitCohorts> {
    return apiClient.get<AppMetricsVisitCohorts>(
      "/amplitude/app-metrics/visit-cohorts/",
      refresh ? { segment, refresh: 1 } : { segment },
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
