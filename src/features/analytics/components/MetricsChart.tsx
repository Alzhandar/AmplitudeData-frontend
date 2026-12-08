"use client";

import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ECharts } from "../echarts-setup";
import { ZoomWindow, activePanels, buildChartOption, chartHeight } from "../chart-option";
import { PANEL_TITLES, PanelId, SERIES, SERIES_ORDER } from "../chart-theme";
import { ChartPoint, MetricKey, SMOOTHING_WINDOW, isAdditive } from "../metrics-data";
import { AppMetricsGroupBy } from "../types";

type MetricsChartProps = {
  points: ChartPoint[];
  previous: (ChartPoint | null)[] | null;
  groupBy: AppMetricsGroupBy;
  /** Currency of the money panel; empty hides the panel. */
  currency: string;
  unavailable: Partial<Record<MetricKey, string>>;
  compare: boolean;
  compareDisabledReason: string | null;
  compareLoading: boolean;
  onCompareChange: (value: boolean) => void;
  stale: boolean;
  summary: string;
  fileStem: string;
  onApplyRange: (start: string, end: string) => void;
};

const DEFAULT_HIDDEN: MetricKey[] = SERIES_ORDER.filter((key) => SERIES[key].hiddenByDefault);
const PANELS: PanelId[] = ["registrations", "tickets", "money"];

function ToggleButton({
  pressed,
  onClick,
  disabled,
  title,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={[
        "inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50",
        pressed ? "border-indigo-200 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function ActionButton({ onClick, disabled, title, children }: { onClick: () => void; disabled?: boolean; title?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export function MetricsChart({
  points,
  previous,
  groupBy,
  currency,
  unavailable,
  compare,
  compareDisabledReason,
  compareLoading,
  onCompareChange,
  stale,
  summary,
  fileStem,
  onApplyRange,
}: MetricsChartProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ECharts | null>(null);
  const zoomRef = useRef<ZoomWindow | null>(null);
  const pointCountRef = useRef(points.length);

  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [zoomed, setZoomed] = useState<ZoomWindow | null>(null);
  const [hidden, setHidden] = useState<Set<MetricKey>>(() => new Set(DEFAULT_HIDDEN));
  const [cumulative, setCumulative] = useState(false);
  const [smooth, setSmooth] = useState(false);
  const [activePanel, setActivePanel] = useState<PanelId>("registrations");

  const compact = width > 0 && width < 640;
  const animate = typeof window === "undefined" ? false : !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const smoothAvailable = groupBy === "day";
  const smoothOn = smooth && smoothAvailable && !cumulative;

  const visibleKeys = useMemo(
    () =>
      SERIES_ORDER.filter((key) => {
        if (SERIES[key].panel !== activePanel) return false;
        if (unavailable[key] !== undefined || hidden.has(key)) return false;
        if (key === "money" && !currency) return false;
        return !(cumulative && !isAdditive(key));
      }),
    [activePanel, unavailable, hidden, currency, cumulative],
  );
  const panelCount = activePanels(visibleKeys).length;
  const panelHeight = useMemo(() => {
    if (fullscreen && typeof window !== "undefined") {
      return Math.max(150, Math.min(320, Math.floor((window.innerHeight - 280) / Math.max(1, panelCount)) - 40));
    }
    return compact ? 120 : 150;
  }, [fullscreen, compact, panelCount]);
  const height = chartHeight(Math.max(1, panelCount), panelHeight);

  pointCountRef.current = points.length;

  useEffect(() => {
    if (!currency && activePanel === "money") setActivePanel("tickets");
  }, [activePanel, currency]);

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
    setZoomed((previousZoom) =>
      previousZoom?.startIndex === next?.startIndex && previousZoom?.endIndex === next?.endIndex ? previousZoom : next,
    );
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
    // The chart swallows every wheel event; only Ctrl/pinch should zoom, a plain wheel must keep scrolling the page.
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
      buildChartOption({
        points,
        previous: compare ? previous : null,
        groupBy,
        visibleKeys,
        cumulative,
        smooth: smoothOn,
        currency,
        zoom: zoomRef.current,
        panelHeight,
        width,
        compact,
        animate,
      }),
      { notMerge: true },
    );
  }, [ready, points, previous, compare, groupBy, visibleKeys, cumulative, smoothOn, currency, panelHeight, width, compact, animate, height]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === wrapperRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  function toggleSeries(key: MetricKey) {
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function resetZoom() {
    zoomRef.current = null;
    setZoomed(null);
    chartRef.current?.dispatchAction({ type: "dataZoom", start: 0, end: 100 });
  }

  function applyZoomToPage() {
    if (!zoomed) return;
    const first = points[zoomed.startIndex];
    const last = points[zoomed.endIndex];
    if (first && last) onApplyRange(first.start, last.end);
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

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void wrapperRef.current?.requestFullscreen?.();
    }
  }

  const nothingVisible = visibleKeys.length === 0;

  return (
    <div
      ref={wrapperRef}
      className={`rounded-2xl border border-slate-200 bg-white ${fullscreen ? "overflow-auto p-5" : ""}`}
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label="Сюжет графика" className="flex min-h-11 max-w-full overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-1">
            {PANELS.map((panel) => {
              const disabled = panel === "money" && !currency;
              const selected = panel === activePanel;
              return (
                <button
                  key={panel}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  disabled={disabled}
                  onClick={() => setActivePanel(panel)}
                  className={`min-h-11 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-40 ${selected ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:text-slate-900"}`}
                >
                  {panel === "tickets" ? "Продажи" : PANEL_TITLES[panel]}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ToggleButton
              pressed={compare && !compareDisabledReason}
              disabled={compareDisabledReason !== null}
              title={compareDisabledReason ?? "Наложить такой же по длине период, который был перед выбранным"}
              onClick={() => onCompareChange(!compare)}
            >
              Сравнить с прошлым периодом{compare && compareLoading ? "…" : ""}
            </ToggleButton>

            <details className="group relative">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 [&::-webkit-details-marker]:hidden">
                Настроить график
                <svg aria-hidden="true" className="h-4 w-4 transition group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m8 10 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </summary>
              <div className="mt-2 grid w-full gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 shadow-lg sm:absolute sm:right-0 sm:z-30 sm:w-[32rem]">
                <div role="group" aria-label="Серии выбранного графика" className="flex flex-wrap gap-2">
                  {SERIES_ORDER.filter((key) => SERIES[key].panel === activePanel).map((key) => {
                    const meta = SERIES[key];
                    const reason = unavailable[key] ?? (cumulative && !isAdditive(key) ? "Покупателей нельзя копить: один гость считается заново в каждом периоде" : undefined);
                    const on = !hidden.has(key) && !reason;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={on}
                        disabled={reason !== undefined}
                        title={reason ?? meta.hint}
                        onClick={() => toggleSeries(key)}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${on ? "border-slate-300 bg-white text-slate-800" : "border-slate-200 bg-slate-100 text-slate-500"} ${reason ? "cursor-not-allowed opacity-50" : ""}`}
                      >
                        <span aria-hidden="true" className="inline-block w-4 border-t-[3px]" style={{ borderColor: on ? meta.color : "#cbd5e1", borderTopStyle: meta.dashed ? "dashed" : "solid" }} />
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-2">
                  <ToggleButton pressed={cumulative} onClick={() => setCumulative((value) => !value)} title="Показывать нарастающий итог с начала периода">
                    Накопительно
                  </ToggleButton>
                  {smoothAvailable ? (
                    <ToggleButton pressed={smoothOn} disabled={cumulative} title={`Скользящее среднее за ${SMOOTHING_WINDOW} дней убирает шум будней и выходных`} onClick={() => setSmooth((value) => !value)}>
                      Среднее за {SMOOTHING_WINDOW} дн.
                    </ToggleButton>
                  ) : null}
                  <ActionButton onClick={resetZoom} disabled={zoomed === null} title="Показать весь выбранный период">Сбросить масштаб</ActionButton>
                  {zoomed ? <ActionButton onClick={applyZoomToPage}>Применить период</ActionButton> : null}
                  <ActionButton onClick={downloadPng} disabled={nothingVisible}>Скачать PNG</ActionButton>
                  <ActionButton onClick={toggleFullscreen}>{fullscreen ? "Выйти из полного экрана" : "На весь экран"}</ActionButton>
                </div>
              </div>
            </details>
          </div>
        </div>
      </div>

      <div className="px-2 pb-2 pt-3 sm:px-4" aria-busy={stale}>
        <div
          role="img"
          aria-label={`${summary}. Те же цифры есть в таблицах ниже.`}
          className={`relative transition-opacity ${stale ? "opacity-60" : ""}`}
          style={{ height: nothingVisible ? 120 : height, touchAction: "pan-y" }}
        >
          <div ref={containerRef} className={nothingVisible ? "invisible h-full w-full" : "h-full w-full"} />
          {nothingVisible ? (
            <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-slate-500">
              Все серии выключены. Включите нужные кнопками над графиком.
            </p>
          ) : null}
        </div>
        <p className="hidden px-2 pb-1 pt-2 text-xs leading-5 text-slate-500 sm:block">
          Ctrl + колесо мыши (на тачпаде — щипок) меняет масштаб, перетаскивание сдвигает период, значок лупы в углу выделяет область.
          Серый фон — период ещё не закончился.
        </p>
      </div>
    </div>
  );
}
