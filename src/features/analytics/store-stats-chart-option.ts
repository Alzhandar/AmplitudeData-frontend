import type { EChartsCoreOption } from "echarts/core";

import { formatAxisLabel, formatNumber, formatPeriod } from "./app-metrics-format";
import { compactNumber } from "./chart-option";
import { CHART_INK } from "./chart-theme";
import { StoreMetricKey, figurePartial, metricsFor, pickCell } from "./store-stats-data";
import { AppMetricsGroupBy, StoreSelection, StoreStatsByStore, StoreStatsCoverage, StoreStatsRow } from "./types";

export const STORE_CHART_HEIGHT = 340;
export const STORE_CHART_HEIGHT_COMPACT = 260;

export type StoreChartInput = {
  rows: StoreStatsRow[];
  store: StoreSelection;
  coverage: StoreStatsByStore<StoreStatsCoverage> | undefined;
  groupBy: AppMetricsGroupBy;
  visible: StoreMetricKey[];
  compact: boolean;
  animate: boolean;
};

function periodTitle(row: StoreStatsRow, groupBy: AppMetricsGroupBy): string {
  const { main, year } = formatPeriod(row.period_start, row.period_end, groupBy);
  return groupBy === "day" ? `${main}.${year}` : `${main} ${year}`;
}

function tooltipHtml(input: StoreChartInput, index: number): string {
  const row = input.rows[index];
  if (!row) return "";
  const note = (text: string) => `<div style="color:${CHART_INK.muted};font-size:11px;margin-top:2px">${text}</div>`;
  const notes = [
    row.in_progress ? "период ещё идёт, последние дни магазин присылает с задержкой" : "",
    figurePartial("total", row, input.coverage, input.store) ? "общие скачивания есть не за весь период" : "",
    figurePartial("deletions", row, input.coverage, input.store) ? "удаления есть не за весь период" : "",
  ]
    .filter(Boolean)
    .map(note)
    .join("");

  const cell = pickCell(row, input.store);
  const lines = metricsFor(input.store)
    .filter((metric) => input.visible.includes(metric.key))
    .map((metric) => {
      const value = cell[metric.key];
      const swatch = `<span style="display:inline-block;width:14px;height:0;border-top:3px solid ${metric.color};margin-right:8px;vertical-align:middle"></span>`;
      return `<div style="display:flex;justify-content:space-between;gap:18px;align-items:baseline;margin-top:3px"><span style="color:${CHART_INK.text}">${swatch}${metric.label}</span><span style="font-variant-numeric:tabular-nums;color:#0f172a;font-weight:600">${value === null ? "—" : formatNumber(value)}</span></div>`;
    })
    .join("");

  return `<div style="min-width:200px"><div style="font-weight:600;color:#0f172a">${periodTitle(row, input.groupBy)}</div>${notes}<div style="margin-top:6px">${lines}</div></div>`;
}

export function buildStoreChartOption(input: StoreChartInput): EChartsCoreOption {
  const { rows, store, groupBy, visible, compact, animate } = input;
  const showSymbols = rows.length <= 45;

  return {
    animation: animate,
    animationDuration: 300,
    grid: { left: compact ? 44 : 52, right: compact ? 12 : 20, top: 16, bottom: 28 },
    tooltip: {
      trigger: "axis",
      confine: true,
      backgroundColor: CHART_INK.surface,
      borderColor: CHART_INK.grid,
      borderWidth: 1,
      padding: [10, 12],
      textStyle: { color: CHART_INK.text, fontSize: 12 },
      axisPointer: { type: "line", lineStyle: { color: CHART_INK.pointer, width: 1 } },
      formatter: (params: unknown) => {
        const first = Array.isArray(params) ? (params[0] as { dataIndex?: number } | undefined) : undefined;
        return tooltipHtml(input, first?.dataIndex ?? 0);
      },
    },
    xAxis: {
      type: "category",
      data: rows.map((row) => row.period_start),
      boundaryGap: false,
      axisLine: { lineStyle: { color: CHART_INK.axis } },
      axisTick: { show: false },
      axisLabel: {
        color: CHART_INK.muted,
        fontSize: 11,
        hideOverlap: true,
        formatter: (value: string) => formatAxisLabel(value, groupBy),
      },
    },
    yAxis: {
      type: "value",
      minInterval: 1,
      splitLine: { lineStyle: { color: CHART_INK.grid } },
      axisLabel: { color: CHART_INK.muted, fontSize: 11, formatter: (value: number) => compactNumber(value) },
    },
    series: metricsFor(store)
      .filter((metric) => visible.includes(metric.key))
      .map((metric) => ({
        name: metric.label,
        type: "line",
        data: rows.map((row) => pickCell(row, store)[metric.key]),
        showSymbol: showSymbols,
        symbolSize: 6,
        itemStyle: { color: metric.color, borderColor: CHART_INK.surface, borderWidth: 2 },
        lineStyle: { color: metric.color, width: 2 },
        areaStyle: metric.key === "downloads" ? { color: metric.color, opacity: 0.08 } : undefined,
        emphasis: { focus: "none", lineStyle: { width: 2 } },
        connectNulls: false,
      })),
  };
}
