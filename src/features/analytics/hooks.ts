import { useEffect, useRef, useState } from "react";

import { analyticsApi } from "./api";
import {
  AppMetricsGroupBy,
  AppMetricsRegistrations,
  AppMetricsTickets,
  DailyActivityItem,
  MobileRegistrationsStats,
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

type RegistrationsState = {
  data: MobileRegistrationsStats | null;
  loading: boolean;
  error: string | null;
};

const initialRegistrationsState: RegistrationsState = {
  data: null,
  loading: true,
  error: null,
};

export function useMobileRegistrationsStats(
  startDate: string,
  endDate: string,
  enabled: boolean = true,
) {
  const [state, setState] = useState<RegistrationsState>(initialRegistrationsState);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();

    const load = async () => {
      setState({ data: null, loading: true, error: null });

      try {
        const data = await analyticsApi.getMobileRegistrationsStats(
          startDate,
          endDate,
          controller.signal,
        );
        setState({ data, loading: false, error: null });
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        const message = error instanceof Error ? error.message : "Не удалось загрузить данные";
        setState({ data: null, loading: false, error: message });
      }
    };

    void load();

    return () => {
      controller.abort();
    };
  }, [startDate, endDate, enabled]);

  return state;
}

type AppMetricsState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

function useAppMetricsResource<T>(
  fetcher: (groupBy: AppMetricsGroupBy, refresh: boolean, signal: AbortSignal) => Promise<T>,
  groupBy: AppMetricsGroupBy,
  enabled: boolean,
) {
  const [state, setState] = useState<AppMetricsState<T>>({ data: null, loading: false, error: null });
  const [reloadKey, setReloadKey] = useState(0);
  const forceRefreshRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();

    const load = async () => {
      const forceRefresh = forceRefreshRef.current;
      forceRefreshRef.current = false;
      setState({ data: null, loading: true, error: null });
      try {
        const data = await fetcher(groupBy, forceRefresh, controller.signal);
        setState({ data, loading: false, error: null });
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        const message = error instanceof Error ? error.message : "Не удалось загрузить данные";
        setState({ data: null, loading: false, error: message });
      }
    };

    void load();

    return () => {
      controller.abort();
    };
  }, [fetcher, groupBy, enabled, reloadKey]);

  return {
    ...state,
    reload: () => {
      forceRefreshRef.current = true;
      setReloadKey((key) => key + 1);
    },
  };
}

const fetchRegistrations = (groupBy: AppMetricsGroupBy, refresh: boolean, signal: AbortSignal): Promise<AppMetricsRegistrations> =>
  analyticsApi.getAppMetricsRegistrations(groupBy, refresh, signal);

const fetchTickets = (groupBy: AppMetricsGroupBy, refresh: boolean, signal: AbortSignal): Promise<AppMetricsTickets> =>
  analyticsApi.getAppMetricsTickets(groupBy, refresh, signal);

export function useAppMetricsRegistrations(groupBy: AppMetricsGroupBy, enabled: boolean) {
  return useAppMetricsResource(fetchRegistrations, groupBy, enabled);
}

export function useAppMetricsTickets(groupBy: AppMetricsGroupBy, enabled: boolean) {
  return useAppMetricsResource(fetchTickets, groupBy, enabled);
}
