import { MetricKey } from "./metrics-data";

export type PanelId = "registrations" | "tickets" | "money";

export type SeriesMeta = {
  label: string;
  color: string;
  panel: PanelId;
  dashed?: boolean;
  area?: boolean;
  /** Drawn again for the previous period when comparison is on. */
  comparable?: boolean;
  hiddenByDefault?: boolean;
  hint: string;
};

/**
 * Categorical slots in fixed order (blue, orange, aqua, amber, green, violet) from the dataviz palette.
 * Checked per panel with the palette validator: adjacent CVD and normal-vision separation pass, contrast vs
 * white is below 3:1 for orange/aqua/amber, which is why every series also has a legend, a tooltip and a table.
 * One colour per entity; the panels are separate plots, so colours repeat nowhere inside one plot.
 */
export const SERIES: Record<MetricKey, SeriesMeta> = {
  valid: { label: "Целевые", color: "#257de0", panel: "registrations", area: true, comparable: true, hint: "Все регистрации, кроме аккаунтов с устройств сотрудников" },
  returned: { label: "Повторно активировались", color: "#00b894", panel: "registrations", hint: "Целевые регистрации, после которых было событие в приложении в любой более поздний день" },
  excluded: { label: "Исключено", color: "#f2a600", panel: "registrations", hiddenByDefault: true, hint: "Регистрации с устройств сотрудников: iPhone, на котором за неделю создано 5 и более аккаунтов" },
  total: { label: "Все регистрации", color: "#64748b", panel: "registrations", dashed: true, hiddenByDefault: true, hint: "Все регистрации, включая исключённые" },
  tickets: { label: "Билеты", color: "#f47230", panel: "tickets", area: true, comparable: true, hint: "Билеты, купленные через приложение, без вычета возвратов" },
  buyers: { label: "Покупатели", color: "#6a4ce2", panel: "tickets", hint: "Уникальные покупатели в периоде; в разных периодах один гость считается заново" },
  money: { label: "Сумма заказов", color: "#008a17", panel: "money", area: true, comparable: true, hint: "Сумма заказов, в которых есть билеты, без вычета возвратов" },
};

export const SERIES_ORDER: MetricKey[] = ["valid", "returned", "excluded", "total", "tickets", "buyers", "money"];

export const PANEL_TITLES: Record<PanelId, string> = {
  registrations: "Регистрации",
  tickets: "Билеты и покупатели",
  money: "Сумма заказов",
};

export const CHART_INK = {
  text: "#334155",
  muted: "#64748b",
  grid: "#e2e8f0",
  axis: "#cbd5e1",
  pointer: "#94a3b8",
  surface: "#ffffff",
  wash: "rgba(100, 116, 139, 0.09)",
};
