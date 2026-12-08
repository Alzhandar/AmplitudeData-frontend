import { useEffect, useRef, useState } from "react";

import { analyticsApi } from "./api";
import {
  AppMetricsCoupons,
  AppMetricsQuery,
  AppMetricsRegistrations,
  AppMetricsTickets,
  DailyActivityItem,
  PresenceStats,
} from "./types";

export type DashboardState = {
  activity: DailyActivityItem[];
  stats: PresenceStats | null;
  loading: boolean;
  error: string | null;
  lastUpdatedAt: string | null;
};

const initialState: DashboardState = {
  activity: [],
  stats: null,
  loading: true,
  error: null,
  lastUpdatedAt: null,
};

export function useAnalyticsDashboard(startDate: string, endDate: string, windowHours: number, enabled: boolean = true) {
  const [state, setState] = useState<DashboardState>(initialState);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();

    const load = async () => {
      // Old values must not look like they belong to the newly selected query.
      setState({
        activity: [],
        stats: null,
        loading: true,
        error: null,
        lastUpdatedAt: null,
      });

      try {
        const [activity, stats] = await Promise.all([
          // The activity endpoint is daily. Show the latest day from the selected range
          // and label this scope explicitly in the table.
          analyticsApi.getDailyActivity(endDate, controller.signal),
          analyticsApi.getPresenceStats(startDate, endDate, windowHours, controller.signal),
        ]);

        setState({
          activity,
          stats,
          loading: false,
          error: null,
          lastUpdatedAt: new Date().toISOString(),
        });
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        const message = error instanceof Error ? error.message : "Не удалось загрузить данные";

        setState({
          activity: [],
          stats: null,
          loading: false,
          error: message,
          lastUpdatedAt: null,
        });
      }
    };

    void load();

    return () => {
      controller.abort();
    };
  }, [startDate, endDate, windowHours, enabled, reloadKey]);

  return { ...state, reload: () => setReloadKey((value) => value + 1) };
}

type AppMetricsState<T> = {
  data: T | null;
  loadedKey: string | null;
  loading: boolean;
  error: string | null;
};

const queryKey = (query: AppMetricsQuery) => `${query.groupBy}|${query.startDate}|${query.endDate}`;

/**
 * Loads one app-metrics resource for a period. While a new period loads, the previous result stays in `data`
 * (`stale` tells it no longer matches the query), so the chart dims instead of flashing empty.
 */
function useAppMetricsResource<T>(
  fetcher: (query: AppMetricsQuery, refresh: boolean, signal: AbortSignal) => Promise<T>,
  query: AppMetricsQuery,
  enabled: boolean,
) {
  const [state, setState] = useState<AppMetricsState<T>>({ data: null, loadedKey: null, loading: false, error: null });
  const [reloadKey, setReloadKey] = useState(0);
  const forceRefreshRef = useRef(false);
  const { groupBy, startDate, endDate } = query;
  const key = queryKey(query);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();

    const load = async () => {
      const forceRefresh = forceRefreshRef.current;
      forceRefreshRef.current = false;
      setState((previous) => ({ ...previous, loading: true, error: null }));
      try {
        const data = await fetcher({ groupBy, startDate, endDate }, forceRefresh, controller.signal);
        setState({ data, loadedKey: key, loading: false, error: null });
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        const message = error instanceof Error ? error.message : "Не удалось загрузить данные";
        setState({ data: null, loadedKey: null, loading: false, error: message });
      }
    };

    void load();

    return () => {
      controller.abort();
    };
  }, [fetcher, groupBy, startDate, endDate, key, enabled, reloadKey]);

  return {
    data: state.data,
    error: state.error,
    loading: enabled && (state.loading || (state.data === null && state.error === null)),
    stale: state.data !== null && state.loadedKey !== key,
    reload: () => {
      forceRefreshRef.current = true;
      setReloadKey((value) => value + 1);
    },
  };
}

const fetchRegistrations = (query: AppMetricsQuery, refresh: boolean, signal: AbortSignal): Promise<AppMetricsRegistrations> =>
  analyticsApi.getAppMetricsRegistrations(query, refresh, signal);

const fetchTickets = (query: AppMetricsQuery, refresh: boolean, signal: AbortSignal): Promise<AppMetricsTickets> =>
  analyticsApi.getAppMetricsTickets(query, refresh, signal);

const fetchCoupons = (query: AppMetricsQuery, refresh: boolean, signal: AbortSignal): Promise<AppMetricsCoupons> =>
  analyticsApi.getAppMetricsCoupons(query, refresh, signal);

export function useAppMetricsRegistrations(query: AppMetricsQuery, enabled: boolean = true) {
  return useAppMetricsResource(fetchRegistrations, query, enabled);
}

export function useAppMetricsTickets(query: AppMetricsQuery, enabled: boolean = true) {
  return useAppMetricsResource(fetchTickets, query, enabled);
}

export function useAppMetricsCoupons(query: AppMetricsQuery, enabled: boolean = true) {
  return useAppMetricsResource(fetchCoupons, query, enabled);
}
