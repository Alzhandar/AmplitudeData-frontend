"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import type { ECharts } from "../echarts-setup";
import { STORE_CHART_HEIGHT, STORE_CHART_HEIGHT_COMPACT, buildStoreChartOption } from "../store-stats-chart-option";
import { DEFAULT_HIDDEN_STORE_METRICS, StoreMetricKey, metricsFor } from "../store-stats-data";
import { AppMetricsGroupBy, StoreSelection, StoreStatsByStore, StoreStatsCoverage, StoreStatsRow } from "../types";

type StoreStatsChartProps = {
  rows: StoreStatsRow[];
  store: StoreSelection;
  coverage: StoreStatsByStore<StoreStatsCoverage> | undefined;
  groupBy: AppMetricsGroupBy;
  stale: boolean;
  summary: string;
};

export function StoreStatsChart({ rows, store, coverage, groupBy, stale, summary }: StoreStatsChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ECharts | null>(null);
  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(0);
  const [hidden, setHidden] = useState<Set<StoreMetricKey>>(() => new Set(DEFAULT_HIDDEN_STORE_METRICS));

  const compact = width > 0 && width < 640;
  const animate = typeof window === "undefined" ? false : !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const metrics = useMemo(() => metricsFor(store), [store]);
  const visible = useMemo(() => metrics.filter((metric) => !hidden.has(metric.key)).map((metric) => metric.key), [metrics, hidden]);

  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | null = null;
    const container = containerRef.current;

    void import("../echarts-setup").then(({ echarts }) => {
      if (disposed || !container) return;
      const chart = echarts.init(container, undefined, { renderer: "canvas" });
      chartRef.current = chart;
      observer = new ResizeObserver(() => {
        chart.resize();
        setWidth(container.clientWidth);
      });
      observer.observe(container);
      setWidth(container.clientWidth);
      setReady(true);
    });

    return () => {
      disposed = true;
      observer?.disconnect();
      chartRef.current?.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    // Only Ctrl/pinch zooms the chart; a plain wheel must keep scrolling the page.
    const host = containerRef.current?.parentElement;
    if (!host) return;
    const letPageScroll = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) event.stopPropagation();
    };
    host.addEventListener("wheel", letPageScroll, { capture: true });
    return () => host.removeEventListener("wheel", letPageScroll, { capture: true });
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!ready || !chart || rows.length === 0) return;
    chart.resize();
    chart.setOption(buildStoreChartOption({ rows, store, coverage, groupBy, visible, compact, animate }), { notMerge: true });
  }, [ready, rows, store, coverage, groupBy, visible, compact, animate, width]);

  function toggle(key: StoreMetricKey) {
    setHidden((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else if (metrics.filter((metric) => !next.has(metric.key)).length > 1) next.add(key);
      return next;
    });
  }

  return (
    <div className="px-3 pb-4 pt-3 sm:px-5">
      <div role="group" aria-label="Показатели на графике" className="mb-3 flex flex-wrap gap-2">
        {metrics.map((metric) => {
          const pressed = !hidden.has(metric.key);
          return (
            <button
              key={metric.key}
              type="button"
              aria-pressed={pressed}
              title={metric.hint}
              onClick={() => toggle(metric.key)}
              className={[
                "inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
                pressed ? "border-indigo-200 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
              ].join(" ")}
            >
              <span aria-hidden="true" className="inline-block h-0 w-4 border-t-[3px]" style={{ borderColor: pressed ? metric.color : "#cbd5e1" }} />
              {metric.label}
            </button>
          );
        })}
      </div>
      <div className={`transition-opacity ${stale ? "opacity-50" : "opacity-100"}`}>
        <div
          ref={containerRef}
          role="img"
          aria-label={summary}
          style={{ height: compact ? STORE_CHART_HEIGHT_COMPACT : STORE_CHART_HEIGHT }}
          className="w-full"
        />
      </div>
    </div>
  );
}
