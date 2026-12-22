import { StoreKey, StorePageFigures, StorePageRow } from "./types";

export type StorePageFigureKey = keyof StorePageFigures;

export type StorePageFigureMeta = {
  key: StorePageFigureKey;
  label: string;
  /** Short name of the figure in the Google Play column of the period table. */
  googleLabel?: string;
  /** What the store gives. A figure it does not give is written «нет» (a figure it gives but has no value yet is «—»). */
  given: Record<StoreKey, boolean>;
  info: string;
};

export const STORE_PAGE_FIGURES: StorePageFigureMeta[] = [
  {
    key: "impressions",
    label: "Показы",
    given: { app_store: true, google_play: false },
    info: "Сколько раз приложение показали в поиске, подборках и на главной странице App Store (отчёт Apple «Обнаружение и взаимодействие», строки «Показы»). Google Play такой цифры разработчику не отдаёт.",
  },
  {
    key: "views",
    label: "Просмотры страницы",
    googleLabel: "Посетители страницы",
    given: { app_store: true, google_play: true },
    info: "App Store — сколько раз открыли страницу приложения («Просмотры страницы продукта»; витрины, страница разработчика и история версий не входят). Google Play — «посетители страницы приложения»: это уникальные посетители, а не просмотры, поэтому цифры двух магазинов не равны по смыслу.",
  },
  {
    key: "installs",
    label: "Установки со страницы",
    given: { app_store: true, google_play: true },
    info: "Сколько человек установило приложение, открыв его страницу. App Store — первые скачивания, начатые со страницы приложения (отчёт Apple «Загрузки приложения», источник «Страница продукта»). Google Play — «Store listing acquisitions». Скачивания из поиска без открытия страницы сюда не входят, поэтому цифра меньше, чем «Новые скачивания» в блоке выше.",
  },
  {
    key: "conversion",
    label: "Конверсия в установку",
    given: { app_store: true, google_play: true },
    info: "Какая доля открывших страницу установила приложение. App Store — наш расчёт: установки со страницы ÷ просмотры страницы продукта (готовой цифры в этих отчётах Apple не даёт). Google Play — его собственная цифра: установки со страницы ÷ посетители страницы. Apple делит на просмотры, Google — на уникальных посетителей, поэтому сравнивать два магазина нужно осторожно.",
  },
];

export const NO_FIGURE = "нет";

export function formatConversion(value: number | null): string {
  if (value === null) return "—";
  return `${(value * 100).toFixed(1).replace(".", ",")}%`;
}

export function hasAnyPageFigure(figures: StorePageFigures): boolean {
  return figures.impressions !== null || figures.views !== null || figures.installs !== null;
}

/** Periods before the first one with any figure of either store are left out, like the downloads table does. */
export function trimLeadingEmptyPages(rows: StorePageRow[]): StorePageRow[] {
  const first = rows.findIndex((row) => hasAnyPageFigure(row.app_store) || hasAnyPageFigure(row.google_play));
  return first <= 0 ? rows : rows.slice(first);
}

export const STORE_LABELS: Record<StoreKey, string> = { app_store: "App Store", google_play: "Google Play" };
