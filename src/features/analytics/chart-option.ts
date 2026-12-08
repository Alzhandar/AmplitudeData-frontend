import type { EChartsCoreOption } from "echarts/core";

import { currencyLabel, formatAxisLabel, formatFullDate, formatMoney, formatNumber, formatPeriod } from "./app-metrics-format";
import { CHART_INK, PANEL_TITLES, PanelId, SERIES, SERIES_ORDER } from "./chart-theme";
import { ChartPoint, MetricKey, isAdditive, transformValues } from "./metrics-data";
import { AppMetricsGroupBy } from "./types";

export type ZoomWindow = { startIndex: number; endIndex: number };

export type ChartOptionInput = {
  points: ChartPoint[];
  previous: (ChartPoint | null)[] | null;
  groupBy: AppMetricsGroupBy;
  visibleKeys: MetricKey[];
  cumulative: boolean;
  smooth: boolean;
  currency: string;
  zoom: ZoomWindow | null;
  panelHeight: number;
  width: number;
  compact: boolean;
  animate: boolean;
};

const PANEL_ORDER: PanelId[] = ["registrations", "tickets", "money"];
const TITLE_HEIGHT = 24;
const PANEL_GAP = 22;
const TOP_PADDING = 6;
const AXIS_LABELS_HEIGHT = 26;
const SLIDER_GAP = 14;
const SLIDER_HEIGHT = 26;
const BOTTOM_PADDING = 10;

export function activePanels(visibleKeys: MetricKey[]): PanelId[] {
  return PANEL_ORDER.filter((panel) => visibleKeys.some((key) => SERIES[key].panel === panel));
}

export function chartHeight(panelCount: number, panelHeight: number): number {
  return (
    TOP_PADDING +
    panelCount * (TITLE_HEIGHT + panelHeight) +
    Math.max(0, panelCount - 1) * PANEL_GAP +
    AXIS_LABELS_HEIGHT +
    SLIDER_GAP +
    SLIDER_HEIGHT +
    BOTTOM_PADDING
  );
}

export function compactNumber(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${trim(value / 1_000_000)} млн`;
  if (abs >= 10_000) return `${trim(value / 1_000)} тыс`;
  return formatNumber(value);
}

function trim(value: number): string {
  return String(Math.round(value * 10) / 10).replace(".", ",");
}

function formatValue(key: MetricKey, value: number, currency: string, smooth: boolean): string {
  if (key === "money") return formatMoney(value, currency);
  if (smooth && !Number.isInteger(value)) return value.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
  return formatNumber(value);
}

type SeriesValues = Map<string, (number | null)[]>;

function seriesData(points: (ChartPoint | null)[], key: MetricKey, options: { cumulative: boolean; smooth: boolean }) {
  const raw = points.map((point) => point?.values[key] ?? 0);
  const transformed = isAdditive(key) ? transformValues(raw, options) : raw;
  return transformed.map((value, index) => (points[index] ? value : null));
}

function periodTitle(point: ChartPoint, groupBy: AppMetricsGroupBy): string {
  const { main, year } = formatPeriod(point.start, point.end, groupBy);
  return groupBy === "day" ? `${main}.${year}` : `${main} ${year}`;
}

function tooltipHtml(input: ChartOptionInput, values: SeriesValues, index: number, panels: PanelId[]): string {
  const point = input.points[index];
  if (!point) return "";
  const { currency, smooth } = input;
  const note = (text: string) => `<div style="color:${CHART_INK.muted};font-size:11px;margin-top:2px">${text}</div>`;
  const notes = [
    point.inProgress ? "период ещё идёт" : "",
    point.partial ? "часть периода: он выходит за выбранные даты" : "",
    input.cumulative ? "накопительный итог" : "",
  ]
    .filter(Boolean)
    .map(note)
    .join("");

  const sections = panels.map((panel) => {
    const rows = input.visibleKeys
      .filter((key) => SERIES[key].panel === panel)
      .map((key) => {
        const meta = SERIES[key];
        const swatch = `<span style="display:inline-block;width:14px;height:0;border-top:${meta.dashed ? "2px dashed" : "3px solid"} ${meta.color};margin-right:8px;vertical-align:middle"></span>`;
        const before = values.get(`${key}:previous`)?.[index];
        const compare =
          before !== null && before !== undefined
            ? `<span style="color:${CHART_INK.muted};margin-left:10px;font-size:11px;font-weight:400">было ${formatValue(key, before, currency, smooth)}</span>`
            : "";
        const now = values.get(key)?.[index] ?? 0;
        return `<div style="display:flex;justify-content:space-between;gap:18px;align-items:baseline;margin-top:3px"><span style="color:${CHART_INK.text}">${swatch}${meta.label}</span><span style="font-variant-numeric:tabular-nums;color:#0f172a;font-weight:600">${formatValue(key, now, currency, smooth)}${compare}</span></div>`;
      })
      .join("");
    return `<div style="margin-top:8px"><div style="color:${CHART_INK.muted};font-size:11px;text-transform:uppercase;letter-spacing:.04em">${PANEL_TITLES[panel]}</div>${rows}</div>`;
  });

  return `<div style="min-width:220px"><div style="font-weight:600;color:#0f172a">${periodTitle(point, input.groupBy)}</div>${notes}${sections.join("")}</div>`;
}

export function buildChartOption(input: ChartOptionInput): EChartsCoreOption {
  const panels = activePanels(input.visibleKeys);
  const { points, groupBy, compact, panelHeight } = input;
  const categories = points.map((point) => point.start);
  const own = { cumulative: input.cumulative, smooth: input.smooth };
  const lastPanel = panels.length - 1;

  const values: SeriesValues = new Map();
  input.visibleKeys.forEach((key) => {
    values.set(key, seriesData(points, key, own));
    if (input.previous && SERIES[key].comparable) values.set(`${key}:previous`, seriesData(input.previous, key, own));
  });

  const right = 16;
  const left = compact ? 44 : 60;
  const markers = points.length * 14 <= input.width - left - right;

  const titles = panels.map((panel, index) => ({
    text: panel === "money" && input.currency ? `${PANEL_TITLES[panel]}, ${currencyLabel(input.currency)}` : PANEL_TITLES[panel],
    left,
    top: TOP_PADDING + index * (TITLE_HEIGHT + panelHeight + PANEL_GAP),
    textStyle: { color: CHART_INK.text, fontSize: 13, fontWeight: 600 },
  }));

  const grids = panels.map((_, index) => ({
    left,
    right,
    top: TOP_PADDING + index * (TITLE_HEIGHT + panelHeight + PANEL_GAP) + TITLE_HEIGHT,
    height: panelHeight,
  }));

  const xAxes = panels.map((_, index) => ({
    type: "category" as const,
    gridIndex: index,
    data: categories,
    boundaryGap: false,
    axisLine: { show: index === lastPanel, lineStyle: { color: CHART_INK.axis } },
    axisTick: { show: index === lastPanel, lineStyle: { color: CHART_INK.axis } },
    axisLabel: {
      show: index === lastPanel,
      color: CHART_INK.muted,
      fontSize: 11,
      hideOverlap: true,
      formatter: (value: string) => formatAxisLabel(value, groupBy),
    },
    splitLine: { show: false },
    axisPointer: { show: true, lineStyle: { color: CHART_INK.pointer, width: 1 }, label: { show: false } },
  }));

  const yAxes = panels.map((_, index) => ({
    type: "value" as const,
    gridIndex: index,
    min: 0,
    splitNumber: 3,
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: CHART_INK.muted, fontSize: 11, formatter: (value: number) => compactNumber(value) },
    splitLine: { lineStyle: { color: CHART_INK.grid, width: 1, type: "solid" as const } },
  }));

  const series = panels.flatMap((panel, panelIndex) => {
    const keys = input.visibleKeys.filter((key) => SERIES[key].panel === panel).sort((a, b) => SERIES_ORDER.indexOf(a) - SERIES_ORDER.indexOf(b));
    return keys.flatMap((key, keyIndex) => {
      const meta = SERIES[key];
      const inProgressIndexes = points.map((point, index) => (point.inProgress ? index : -1)).filter((index) => index >= 0);
      const main = {
        type: "line" as const,
        id: key,
        name: meta.label,
        xAxisIndex: panelIndex,
        yAxisIndex: panelIndex,
        data: values.get(key),
        symbol: "circle",
        symbolSize: 8,
        showSymbol: markers,
        showAllSymbol: true,
        lineStyle: { width: 2, color: meta.color, type: meta.dashed ? ("dashed" as const) : ("solid" as const) },
        itemStyle: { color: meta.color, borderColor: CHART_INK.surface, borderWidth: 2 },
        areaStyle: meta.area ? { color: meta.color, opacity: 0.1 } : undefined,
        emphasis: { scale: 1.4, itemStyle: { color: meta.color, borderColor: CHART_INK.surface, borderWidth: 2 } },
        z: 3,
        markArea:
          keyIndex === 0 && inProgressIndexes.length > 0
            ? {
                silent: true,
                itemStyle: { color: CHART_INK.wash },
                data: inProgressIndexes.map((index) => [{ xAxis: categories[Math.max(0, index - 1)] }, { xAxis: categories[index] }]),
              }
            : undefined,
      };
      const previous =
        input.previous && meta.comparable
          ? [
              {
                type: "line" as const,
                id: `${key}:previous`,
                name: `${meta.label}, прошлый период`,
                xAxisIndex: panelIndex,
                yAxisIndex: panelIndex,
                data: values.get(`${key}:previous`),
                symbol: "none",
                lineStyle: { width: 1.5, color: meta.color, type: "dashed" as const, opacity: 0.55 },
                itemStyle: { color: meta.color },
                silent: true,
                tooltip: { show: false },
                z: 2,
              },
            ]
          : [];
      return [main, ...previous];
    });
  });

  const allAxes = panels.map((_, index) => index);
  const zoomRange = input.zoom ? { startValue: input.zoom.startIndex, endValue: input.zoom.endIndex } : { start: 0, end: 100 };
  const sliderTop = chartHeight(panels.length, panelHeight) - SLIDER_HEIGHT - BOTTOM_PADDING;

  return {
    animation: input.animate,
    animationDuration: 250,
    textStyle: { fontFamily: "inherit" },
    title: titles,
    grid: grids,
    xAxis: xAxes,
    yAxis: yAxes,
    series,
    axisPointer: { link: [{ xAxisIndex: "all" }], snap: true, lineStyle: { color: CHART_INK.pointer, width: 1 } },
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
        return typeof index === "number" ? tooltipHtml(input, values, index, panels) : "";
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
          xAxisIndex: allAxes,
          filterMode: "filter",
          title: { zoom: "Выделить область для увеличения", back: "Вернуть предыдущий масштаб" },
          brushStyle: { color: "rgba(79, 70, 229, 0.12)", borderColor: "#4f46e5" },
        },
      },
    },
    dataZoom: [
      {
        type: "inside",
        xAxisIndex: allAxes,
        filterMode: "filter",
        zoomOnMouseWheel: "ctrl",
        moveOnMouseMove: true,
        moveOnMouseWheel: false,
        preventDefaultMouseMove: false,
        minValueSpan: Math.min(3, Math.max(1, points.length - 1)),
        ...zoomRange,
      },
      {
        type: "slider",
        xAxisIndex: allAxes,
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
        minValueSpan: Math.min(3, Math.max(1, points.length - 1)),
        ...zoomRange,
      },
    ],
  };
}
