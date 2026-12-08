import type { EChartsCoreOption } from "echarts/core";

import { formatAxisLabel, formatFullDate, formatNumber, formatPeriod } from "./app-metrics-format";
import { compactNumber, ZoomWindow } from "./chart-option";
import { CHART_INK } from "./chart-theme";
import { CouponPoint, cumulativeValues } from "./coupons-data";
import { AppMetricsGroupBy, CouponGroup } from "./types";

export type CouponMetric = "created" | "used";

export const COUPON_SERIES: Record<CouponMetric, { label: string; color: string; hint: string }> = {
  created: { label: "Создано", color: "#257de0", hint: "Купоны, созданные в этот день, неделю или месяц" },
  used: { label: "Применено", color: "#f47230", hint: "Купоны, применённые в этот период (в том числе созданные раньше)" },
};

export const COUPON_METRICS: CouponMetric[] = ["created", "used"];

export const COUPON_PLOT_HEIGHT = 260;
const TOP = 14;
const AXIS_LABELS_HEIGHT = 26;
const SLIDER_GAP = 14;
const SLIDER_HEIGHT = 26;
const BOTTOM = 10;

export const COUPON_CHART_HEIGHT = TOP + COUPON_PLOT_HEIGHT + AXIS_LABELS_HEIGHT + SLIDER_GAP + SLIDER_HEIGHT + BOTTOM;

export type CouponChartInput = {
  points: CouponPoint[];
  groups: CouponGroup[];
  groupBy: AppMetricsGroupBy;
  visible: CouponMetric[];
  cumulative: boolean;
  zoom: ZoomWindow | null;
  width: number;
  compact: boolean;
  animate: boolean;
};

function periodTitle(point: CouponPoint, groupBy: AppMetricsGroupBy): string {
  const { main, year } = formatPeriod(point.start, point.end, groupBy);
  return groupBy === "day" ? `${main}.${year}` : `${main} ${year}`;
}

function tooltipHtml(input: CouponChartInput, values: Record<CouponMetric, number[]>, index: number): string {
  const point = input.points[index];
  if (!point) return "";
  const note = (text: string) => `<div style="color:${CHART_INK.muted};font-size:11px;margin-top:2px">${text}</div>`;
  const notes = [
    point.inProgress ? "период ещё идёт" : "",
    point.partial ? "часть периода: он выходит за выбранные даты" : "",
    input.cumulative ? "накопительный итог" : "",
  ]
    .filter(Boolean)
    .map(note)
    .join("");

  const totals = input.visible
    .map((metric) => {
      const meta = COUPON_SERIES[metric];
      const swatch = `<span style="display:inline-block;width:14px;height:0;border-top:3px solid ${meta.color};margin-right:8px;vertical-align:middle"></span>`;
      return `<div style="display:flex;justify-content:space-between;gap:18px;align-items:baseline;margin-top:3px"><span style="color:${CHART_INK.text}">${swatch}${meta.label}</span><span style="font-variant-numeric:tabular-nums;color:#0f172a;font-weight:600">${formatNumber(values[metric][index] ?? 0)}</span></div>`;
    })
    .join("");

  const breakdown = input.groups
    .filter((group) => point.byGroup[group.key])
    .map((group) => {
      const cell = point.byGroup[group.key];
      const parts = input.visible.map((metric) => `${formatNumber(cell[metric])}`).join(" / ");
      return `<div style="display:flex;justify-content:space-between;gap:18px;margin-top:3px"><span style="color:${CHART_INK.text}">${group.label}</span><span style="font-variant-numeric:tabular-nums;color:#0f172a">${parts}</span></div>`;
    })
    .join("");

  const legend = input.visible.map((metric) => COUPON_SERIES[metric].label.toLowerCase()).join(" / ");
  const breakdownBlock =
    breakdown && !input.cumulative
      ? `<div style="margin-top:8px"><div style="color:${CHART_INK.muted};font-size:11px;text-transform:uppercase;letter-spacing:.04em">По группам: ${legend}</div>${breakdown}</div>`
      : "";

  return `<div style="min-width:220px"><div style="font-weight:600;color:#0f172a">${periodTitle(point, input.groupBy)}</div>${notes}<div style="margin-top:8px">${totals}</div>${breakdownBlock}</div>`;
}

export function buildCouponChartOption(input: CouponChartInput): EChartsCoreOption {
  const { points, groupBy, compact } = input;
  const categories = points.map((point) => point.start);
  const left = compact ? 44 : 60;
  const right = 16;
  const markers = points.length * 14 <= input.width - left - right;
  const inProgress = points.map((point, index) => (point.inProgress ? index : -1)).filter((index) => index >= 0);

  const values: Record<CouponMetric, number[]> = {
    created: input.cumulative ? cumulativeValues(points.map((p) => p.created)) : points.map((p) => p.created),
    used: input.cumulative ? cumulativeValues(points.map((p) => p.used)) : points.map((p) => p.used),
  };

  const series = input.visible.map((metric, index) => {
    const meta = COUPON_SERIES[metric];
    return {
      type: "line" as const,
      id: metric,
      name: meta.label,
      data: values[metric],
      symbol: "circle",
      symbolSize: 8,
      showSymbol: markers,
      showAllSymbol: true,
      lineStyle: { width: 2, color: meta.color },
      itemStyle: { color: meta.color, borderColor: CHART_INK.surface, borderWidth: 2 },
      areaStyle: metric === "created" ? { color: meta.color, opacity: 0.1 } : undefined,
      emphasis: { scale: 1.4, itemStyle: { color: meta.color, borderColor: CHART_INK.surface, borderWidth: 2 } },
      z: 3,
      markArea:
        index === 0 && inProgress.length > 0
          ? {
              silent: true,
              itemStyle: { color: CHART_INK.wash },
              data: inProgress.map((position) => [{ xAxis: categories[Math.max(0, position - 1)] }, { xAxis: categories[position] }]),
            }
          : undefined,
    };
  });

  const zoomRange = input.zoom ? { startValue: input.zoom.startIndex, endValue: input.zoom.endIndex } : { start: 0, end: 100 };
  const minSpan = Math.min(3, Math.max(1, points.length - 1));
  const sliderTop = COUPON_CHART_HEIGHT - SLIDER_HEIGHT - BOTTOM;

  return {
    animation: input.animate,
    animationDuration: 250,
    textStyle: { fontFamily: "inherit" },
    grid: { left, right, top: TOP, height: COUPON_PLOT_HEIGHT },
    xAxis: {
      type: "category",
      data: categories,
      boundaryGap: false,
      axisLine: { lineStyle: { color: CHART_INK.axis } },
      axisTick: { lineStyle: { color: CHART_INK.axis } },
      axisLabel: {
        color: CHART_INK.muted,
        fontSize: 11,
        hideOverlap: true,
        formatter: (value: string) => formatAxisLabel(value, groupBy),
      },
      splitLine: { show: false },
      axisPointer: { show: true, lineStyle: { color: CHART_INK.pointer, width: 1 }, label: { show: false } },
    },
    yAxis: {
      type: "value",
      min: 0,
      splitNumber: 4,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: CHART_INK.muted, fontSize: 11, formatter: (value: number) => compactNumber(value) },
      splitLine: { lineStyle: { color: CHART_INK.grid, width: 1, type: "solid" } },
    },
    series,
    tooltip: {
      trigger: "axis",
      confine: true,
      transitionDuration: 0.1,
      backgroundColor: CHART_INK.surface,
      borderColor: CHART_INK.grid,
      borderWidth: 1,
      padding: 12,
      textStyle: { color: CHART_INK.text, fontSize: 12 },
      extraCssText: "box-shadow:0 8px 24px rgba(15,23,42,.14);border-radius:12px;",
      axisPointer: { type: "line", lineStyle: { color: CHART_INK.pointer, width: 1 } },
      formatter: (params: unknown) => {
        const list = Array.isArray(params) ? params : [params];
        const index = (list[0] as { dataIndex?: number } | undefined)?.dataIndex;
        return typeof index === "number" ? tooltipHtml(input, values, index) : "";
      },
    },
    toolbox: {
      right: 4,
      top: 0,
      itemSize: 16,
      itemGap: 8,
      iconStyle: { borderColor: CHART_INK.muted, borderWidth: 1.4 },
      emphasis: { iconStyle: { borderColor: "#4f46e5", textFill: CHART_INK.text } },
      feature: {
        dataZoom: {
          yAxisIndex: "none",
          filterMode: "filter",
          title: { zoom: "Выделить область для увеличения", back: "Вернуть предыдущий масштаб" },
          brushStyle: { color: "rgba(79, 70, 229, 0.12)", borderColor: "#4f46e5" },
        },
      },
    },
    dataZoom: [
      {
        type: "inside",
        filterMode: "filter",
        zoomOnMouseWheel: "ctrl",
        moveOnMouseMove: true,
        moveOnMouseWheel: false,
        preventDefaultMouseMove: false,
        minValueSpan: minSpan,
        ...zoomRange,
      },
      {
        type: "slider",
        filterMode: "filter",
        top: sliderTop,
        height: SLIDER_HEIGHT,
        left,
        right,
        brushSelect: false,
        showDataShadow: false,
        borderColor: CHART_INK.grid,
        fillerColor: "rgba(79, 70, 229, 0.12)",
        backgroundColor: "#f8fafc",
        handleSize: "100%",
        handleStyle: { color: CHART_INK.surface, borderColor: CHART_INK.pointer },
        moveHandleStyle: { color: CHART_INK.pointer },
        textStyle: { color: CHART_INK.muted, fontSize: 11 },
        labelFormatter: (_: number, valueStr: string) => (valueStr ? formatFullDate(valueStr) : ""),
        minValueSpan: minSpan,
        ...zoomRange,
      },
    ],
  };
}
