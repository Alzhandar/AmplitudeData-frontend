import { useEffect, useRef, useState } from "react";

import { analyticsApi } from "./api";
import {
  AppEvents,
  AppEventsQuery,
  AppMetricsCoupons,
  AppMetricsQuery,
  AppMetricsRegistrations,
  AppMetricsVisitCohorts,
  AppMetricsStorePage,
  AppMetricsStoreQuality,
  AppMetricsStoreReviews,
  AppMetricsStoreStats,
  AppMetricsTickets,
  StoreReviewsQuery,
  PresenceStats,
  VisitCohortSegment,
} from "./types";

export type PresenceState = {
  stats: PresenceStats | null;
  loading: boolean;
  error: string | null;
  lastUpdatedAt: string | null;
  cached: boolean;
};

export function usePresenceStats(startDate: string, endDate: string, windowHours: number, enabled: boolean = true) {
  const [state, setState] = useState<PresenceState>({ stats: null, loading: enabled, error: null, lastUpdatedAt: null, cached: false });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();

    const load = async () => {
      // Old values must not look like they belong to the newly selected query.
      setState({ stats: null, loading: true, error: null, lastUpdatedAt: null, cached: false });
      try {
        const stats = await analyticsApi.getPresenceStats(startDate, endDate, windowHours, controller.signal);
        setState({
          stats,
          loading: false,
          error: null,
          lastUpdatedAt: stats.computed_at ?? stats.cached_at ?? new Date().toISOString(),
          cached: Boolean(stats.cached),
        });
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        const message = error instanceof Error ? error.message : "Не удалось загрузить данные";
        setState({ stats: null, loading: false, error: message, lastUpdatedAt: null, cached: false });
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

const queryKey = (query: AppMetricsQuery) => `${query.groupBy}|${query.startDate}|${query.endDate}|${query.country ?? ""}`;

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
  const { groupBy, startDate, endDate, country } = query;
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
        const data = await fetcher({ groupBy, startDate, endDate, country }, forceRefresh, controller.signal);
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
  }, [fetcher, groupBy, startDate, endDate, country, key, enabled, reloadKey]);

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

const fetchStoreStats = (query: AppMetricsQuery, refresh: boolean, signal: AbortSignal): Promise<AppMetricsStoreStats> =>
  analyticsApi.getAppMetricsStoreStats(query, refresh, signal);

export function useAppMetricsRegistrations(query: AppMetricsQuery, enabled: boolean = true) {
  return useAppMetricsResource(fetchRegistrations, query, enabled);
}

export function useAppMetricsTickets(query: AppMetricsQuery, enabled: boolean = true) {
  return useAppMetricsResource(fetchTickets, query, enabled);
}

export function useAppMetricsStoreStats(query: AppMetricsQuery, enabled: boolean = true) {
  return useAppMetricsResource(fetchStoreStats, query, enabled);
}

const fetchStorePage = (query: AppMetricsQuery, refresh: boolean, signal: AbortSignal): Promise<AppMetricsStorePage> =>
  analyticsApi.getAppMetricsStorePage(query, refresh, signal);

const fetchStoreQuality = (query: AppMetricsQuery, refresh: boolean, signal: AbortSignal): Promise<AppMetricsStoreQuality> =>
  analyticsApi.getAppMetricsStoreQuality(query, refresh, signal);

export function useAppMetricsStorePage(query: AppMetricsQuery, enabled: boolean = true) {
  return useAppMetricsResource(fetchStorePage, query, enabled);
}

export function useAppMetricsStoreQuality(query: AppMetricsQuery, enabled: boolean = true) {
  return useAppMetricsResource(fetchStoreQuality, query, enabled);
}

/** The store reviews of a period; the previous list stays on screen (`stale`) while a changed filter loads. */
export function useAppMetricsStoreReviews(query: StoreReviewsQuery, enabled: boolean = true) {
  const [state, setState] = useState<{ data: AppMetricsStoreReviews | null; loadedKey: string | null; loading: boolean; error: string | null }>({
    data: null,
    loadedKey: null,
    loading: false,
    error: null,
  });
  const [reloadKey, setReloadKey] = useState(0);
  const { startDate, endDate, store, rating, limit } = query;
  const key = `${startDate}|${endDate}|${store}|${rating ?? ""}|${limit}`;

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const controller = new AbortController();
    const load = async () => {
      setState((previous) => ({ ...previous, loading: true, error: null }));
      try {
        const data = await analyticsApi.getAppMetricsStoreReviews({ startDate, endDate, store, rating, limit }, controller.signal);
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
  }, [startDate, endDate, store, rating, limit, key, enabled, reloadKey]);

  return {
    data: state.data,
    error: state.error,
    loading: enabled && (state.loading || (state.data === null && state.error === null)),
    stale: state.data !== null && state.loadedKey !== key,
    reload: () => setReloadKey((value) => value + 1),
  };
}

export function useAppMetricsCoupons(query: AppMetricsQuery, enabled: boolean = true) {
  return useAppMetricsResource(fetchCoupons, query, enabled);
}

/**
 * Event counts for a period and a search text. The previous list stays visible while the next one loads
 * (`stale`), because counting events takes several seconds.
 */
export function useAppEvents(query: AppEventsQuery, enabled: boolean = true) {
  const [state, setState] = useState<{ data: AppEvents | null; loadedKey: string | null; loading: boolean; error: string | null }>({
    data: null,
    loadedKey: null,
    loading: false,
    error: null,
  });
  const [reloadKey, setReloadKey] = useState(0);
  const forceRefreshRef = useRef(false);
  const { startDate, endDate, query: text, limit } = query;
  const key = `${startDate}|${endDate}|${text}|${limit}`;

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();

    const load = async () => {
      const refresh = forceRefreshRef.current;
      forceRefreshRef.current = false;
      setState((previous) => ({ ...previous, loading: true, error: null }));
      try {
        const data = await analyticsApi.getAppEvents({ startDate, endDate, query: text, limit }, refresh, controller.signal);
        setState({ data, loadedKey: key, loading: false, error: null });
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        const message = error instanceof Error ? error.message : "Не удалось загрузить данные";
        setState((previous) => ({ ...previous, loading: false, error: message }));
      }
    };

    void load();

    return () => {
      controller.abort();
    };
  }, [startDate, endDate, text, limit, key, enabled, reloadKey]);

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

/**
 * Guest cohorts by the month of the first visit (`new`: new guests, `bonus`: guests who spend bonuses, `coupon`: guests
 * who were issued a coupon, `app`: guests who come through the mobile app). They do not depend on the page period, so
 * the data is loaded when the section opens or the segment changes, and again only on request (`reload` asks the
 * backend to recount). The table of another segment is never shown while loading.
 */
export function useVisitCohorts(segment: VisitCohortSegment, enabled: boolean = true) {
  const [state, setState] = useState<{
    data: AppMetricsVisitCohorts | null;
    segment: VisitCohortSegment;
    loading: boolean;
    error: string | null;
  }>({
    data: null,
    segment,
    loading: false,
    error: null,
  });
  const [reloadKey, setReloadKey] = useState(0);
  const forceRefreshRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();

    const load = async () => {
      const refresh = forceRefreshRef.current;
      forceRefreshRef.current = false;
      setState((previous) => ({
        ...previous,
        data: previous.segment === segment ? previous.data : null,
        segment,
        loading: true,
        error: null,
      }));
      try {
        const data = await analyticsApi.getVisitCohorts(segment, refresh, controller.signal);
        setState({ data, segment, loading: false, error: null });
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        const message = error instanceof Error ? error.message : "Не удалось загрузить данные";
        setState((previous) => ({ ...previous, loading: false, error: message }));
      }
    };

    void load();

    return () => {
      controller.abort();
    };
  }, [enabled, segment, reloadKey]);

  const current = state.segment === segment;

  return {
    data: current ? state.data : null,
    error: current ? state.error : null,
    loading: enabled && (!current || state.loading || (state.data === null && state.error === null)),
    reload: () => {
      forceRefreshRef.current = true;
      setReloadKey((value) => value + 1);
    },
  };
}
