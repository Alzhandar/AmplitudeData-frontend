"use client";

import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ECharts } from "../echarts-setup";
import { ZoomWindow } from "../chart-option";
import {
  COUPON_CHART_HEIGHT,
  COUPON_METRICS,
  COUPON_SERIES,
  CouponMetric,
  buildCouponChartOption,
} from "../coupons-chart-option";
import { CouponPoint } from "../coupons-data";
import { AppMetricsGroupBy, CouponGroup } from "../types";

type CouponsChartProps = {
  points: CouponPoint[];
  groups: CouponGroup[];
  groupBy: AppMetricsGroupBy;
  stale: boolean;
  summary: string;
  fileStem: string;
};

const BUTTON =
  "inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50";

function ActionButton({ onClick, disabled, title, children }: { onClick: () => void; disabled?: boolean; title?: string; children: ReactNode }) {
  return (
    <button type="button" title={title} disabled={disabled} onClick={onClick} className={`${BUTTON} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>
      {children}
    </button>
  );
}

export function CouponsChart({ points, groups, groupBy, stale, summary, fileStem }: CouponsChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ECharts | null>(null);
  const zoomRef = useRef<ZoomWindow | null>(null);
  const pointCountRef = useRef(points.length);

  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(0);
  const [zoomed, setZoomed] = useState<ZoomWindow | null>(null);
  const [hidden, setHidden] = useState<Set<CouponMetric>>(() => new Set());
  const [cumulative, setCumulative] = useState(false);

  const compact = width > 0 && width < 640;
  const animate = typeof window === "undefined" ? false : !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const visible = useMemo(() => COUPON_METRICS.filter((metric) => !hidden.has(metric)), [hidden]);

  pointCountRef.current = points.length;

  const handleZoom = useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const options = chart.getOption() as { dataZoom?: { startValue?: number; endValue?: number }[] };
    const zoom = options.dataZoom?.[0];
    if (!zoom || zoom.startValue === undefined || zoom.endValue === undefined) return;
    const last = pointCountRef.current - 1;
    const startIndex = Math.max(0, Math.round(zoom.startValue));
    const endIndex = Math.min(last, Math.round(zoom.endValue));
    const next = startIndex <= 0 && endIndex >= last ? null : { startIndex, endIndex };
    zoomRef.current = next;
    setZoomed((previous) => (previous?.startIndex === next?.startIndex && previous?.endIndex === next?.endIndex ? previous : next));
  }, []);

  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | null = null;
    const container = containerRef.current;

    void import("../echarts-setup").then(({ echarts }) => {
      if (disposed || !container) return;
      const chart = echarts.init(container, undefined, { renderer: "canvas" });
      chartRef.current = chart;
      chart.on("datazoom", handleZoom);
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
  }, [handleZoom]);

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

  const periodKey = `${groupBy}|${points[0]?.start ?? ""}|${points[points.length - 1]?.start ?? ""}|${points.length}`;
  useEffect(() => {
    zoomRef.current = null;
    setZoomed(null);
  }, [periodKey]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!ready || !chart || points.length === 0) return;
    chart.resize();
    chart.setOption(
      buildCouponChartOption({ points, groups, groupBy, visible, cumulative, zoom: zoomRef.current, width, compact, animate }),
      { notMerge: true },
    );
  }, [ready, points, groups, groupBy, visible, cumulative, width, compact, animate]);

  function toggleMetric(metric: CouponMetric) {
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(metric)) next.delete(metric);
      else next.add(metric);
      return next;
    });
  }

  function resetZoom() {
    zoomRef.current = null;
    setZoomed(null);
    chartRef.current?.dispatchAction({ type: "dataZoom", start: 0, end: 100 });
  }

  function downloadPng() {
    const url = chartRef.current?.getDataURL({ type: "png", pixelRatio: 2, backgroundColor: "#ffffff" });
    if (!url) return;
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileStem}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  const nothingVisible = visible.length === 0;

  return (
    <div>
      <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Что показывать на графике" className="flex flex-wrap gap-2">
            {COUPON_METRICS.map((metric) => {
              const meta = COUPON_SERIES[metric];
              const on = !hidden.has(metric);
              return (
                <button
                  key={metric}
                  type="button"
                  aria-pressed={on}
                  title={meta.hint}
                  onClick={() => toggleMetric(metric)}
                  className={`${BUTTON} ${on ? "border-slate-300 bg-white text-slate-800 hover:bg-slate-50" : "border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600"}`}
                >
                  <span aria-hidden="true" className="inline-block w-4 border-t-[3px]" style={{ borderColor: on ? meta.color : "#cbd5e1" }} />
                  {meta.label}
                </button>
              );
            })}
          </div>

          <details className="group relative">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 [&::-webkit-details-marker]:hidden">
              Настроить график
              <svg aria-hidden="true" className="h-4 w-4 transition group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m8 10 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </summary>
            <div className="mt-2 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 shadow-lg sm:absolute sm:right-0 sm:z-30 sm:w-max">
              <button
                type="button"
                aria-pressed={cumulative}
                title="Показывать нарастающий итог с начала периода"
                onClick={() => setCumulative((value) => !value)}
                className={`${BUTTON} ${cumulative ? "border-indigo-200 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
              >
                Накопительно
              </button>
              <ActionButton onClick={resetZoom} disabled={zoomed === null} title="Показать весь выбранный период">
                Сбросить масштаб
              </ActionButton>
              <ActionButton onClick={downloadPng} disabled={nothingVisible} title="Скачать картинку графика">
                Скачать PNG
              </ActionButton>
            </div>
          </details>
        </div>
      </div>

      <div className="px-2 pb-2 pt-3 sm:px-4" aria-busy={stale}>
        <div
          role="img"
          aria-label={`${summary}. Те же цифры есть в таблице ниже.`}
          className={`relative transition-opacity ${stale ? "opacity-60" : ""}`}
          style={{ height: nothingVisible ? 120 : COUPON_CHART_HEIGHT, touchAction: "pan-y" }}
        >
          <div ref={containerRef} className={nothingVisible ? "invisible h-full w-full" : "h-full w-full"} />
          {nothingVisible ? (
            <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-slate-500">
              Все линии выключены. Включите нужные кнопками над графиком.
            </p>
          ) : null}
        </div>
        <p className="px-2 pb-1 pt-2 text-xs leading-5 text-slate-500">
          «Выдано» и «Применено» считаются по своим датам: применить можно купон, выданный раньше, поэтому линии не обязаны совпадать.
          <span className="hidden sm:inline"> Ctrl + колесо мыши (на тачпаде — щипок) меняет масштаб, перетаскивание сдвигает период.</span> Серый фон — период ещё не закончился.
        </p>
      </div>
    </div>
  );
}
