"use client";

import { ReactNode, useMemo } from "react";

import { Skeleton } from "@/features/common/components/ui/Skeleton";
import { downloadCsv, formatFullDate, formatNumber, formatPeriod, formatPeriodPlain, formatShortDateTime } from "../app-metrics-format";
import { useAppMetricsStorePage } from "../hooks";
import { DateRange } from "../period";
import {
  formatConversion,
  NO_FIGURE,
  STORE_LABELS,
  STORE_PAGE_FIGURES,
  StorePageFigureKey,
  StorePageFigureMeta,
  trimLeadingEmptyPages,
} from "../store-page-data";
import { AnalyticsCountry, AppMetricsGroupBy, AppMetricsQuery, StoreKey, StorePageFigures } from "../types";
import { ErrorBanner } from "./error-banner";
import { MetricInfoPopover } from "./MetricInfoPopover";
import { Segmented } from "./Segmented";

type StorePageSectionProps = {
  range: DateRange;
  groupBy: AppMetricsGroupBy;
  onGroupByChange: (groupBy: AppMetricsGroupBy) => void;
  country: AnalyticsCountry;
};

const GROUPS: { value: AppMetricsGroupBy; label: string }[] = [
  { value: "day", label: "Дни" },
  { value: "week", label: "Недели" },
  { value: "month", label: "Месяцы" },
];

const COUNTRY_TITLES: Record<AnalyticsCountry, string> = { kz: "Казахстан", uz: "Узбекистан", all: "все страны" };
const STORES: StoreKey[] = ["app_store", "google_play"];

/** Column titles of the period table; the store above them says whose figures they are. */
const PERIOD_TITLES: Record<StoreKey, Record<StorePageFigureKey, string>> = {
  app_store: { impressions: "Показы", views: "Просмотры", installs: "Установки", conversion: "Конверсия" },
  google_play: { impressions: "Показы", views: "Посетители", installs: "Установки", conversion: "Конверсия" },
};

const TH = "px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-5";
const TD = "px-4 py-3 text-right tabular-nums text-slate-700 sm:px-5";
// The period table has eight figure columns, so its cells are tighter to fit a desktop width without sideways scrolling.
const TH_PERIOD = "px-3 py-3 text-right text-[11px] font-semibold uppercase leading-4 tracking-wide text-slate-500";
const TD_PERIOD = "px-3 py-3 text-right tabular-nums text-slate-700";

/** «нет» — the store never gives this figure; «—» — it does, but there is no value for the period yet. */
function Figure({ meta, store, figures }: { meta: StorePageFigureMeta; store: StoreKey; figures: StorePageFigures }) {
  if (!meta.given[store]) {
    return <span className="text-slate-400">{NO_FIGURE}</span>;
  }
  const value = figures[meta.key];
  if (value === null) return <>—</>;
  return <>{meta.key === "conversion" ? formatConversion(value) : formatNumber(value)}</>;
}

function figureCsv(meta: StorePageFigureMeta, store: StoreKey, figures: StorePageFigures): string | number {
  if (!meta.given[store]) return NO_FIGURE;
  const value = figures[meta.key];
  if (value === null) return "";
  return meta.key === "conversion" ? formatConversion(value) : value;
}

function Card({ children, busy }: { children: ReactNode; busy: boolean }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-busy={busy}>
      {children}
    </article>
  );
}

export function StorePageSection({ range, groupBy, onGroupByChange, country }: StorePageSectionProps) {
  const query: AppMetricsQuery = { groupBy, startDate: range.start, endDate: range.end, country };
  const page = useAppMetricsStorePage(query);
  const data = page.data;
  const firstLoad = page.loading && data === null;
  const rows = useMemo(() => trimLeadingEmptyPages(data?.rows ?? []), [data]);
  const rangeText = `${formatFullDate(range.start)} – ${formatFullDate(range.end)}`;
  const throughText = data
    ? STORES.map((store) => {
        const through = data.coverage[store].views_through;
        return through ? `${STORE_LABELS[store]} по ${formatFullDate(through)}` : null;
      })
        .filter(Boolean)
        .join(" · ")
    : "";
  const notSynced = data !== null && data.stores_synced_at === null;

  function exportCsv() {
    if (!data) return;
    const line = (label: string, apple: StorePageFigures, google: StorePageFigures) => [
      label,
      ...STORE_PAGE_FIGURES.map((meta) => figureCsv(meta, "app_store", apple)),
      ...STORE_PAGE_FIGURES.map((meta) => figureCsv(meta, "google_play", google)),
    ];
    downloadCsv(`store-page-${country}-${groupBy}-${range.start}-${range.end}.csv`, [
      [
        "Период",
        ...STORE_PAGE_FIGURES.map((meta) => `${meta.label} App Store`),
        ...STORE_PAGE_FIGURES.map((meta) => `${meta.googleLabel ?? meta.label} Google Play`),
      ],
      ...[...rows].reverse().map((row) => line(formatPeriodPlain(row.period_start, row.period_end, groupBy), row.app_store, row.google_play)),
      line("Итого", data.totals.app_store, data.totals.google_play),
    ]);
  }

  return (
    <Card busy={page.loading}>
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h3 className="text-base font-semibold text-slate-950">Страница приложения в магазине</h3>
          <p className="mt-0.5 text-sm text-slate-500">
            {rangeText}
            {country !== "all" ? ` · ${COUNTRY_TITLES[country]}` : ""}
          </p>
          {throughText ? <p className="text-xs text-slate-400">Данные: {throughText}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented options={GROUPS} value={groupBy} onChange={onGroupByChange} label="Шаг таблицы" hideLabel />
          <button
            type="button"
            onClick={exportCsv}
            disabled={!data || rows.length === 0}
            className="inline-flex h-11 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            Скачать CSV
          </button>
          <button
            type="button"
            onClick={page.reload}
            disabled={page.loading}
            className="inline-flex h-11 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            Обновить
          </button>
        </div>
      </div>

      {page.error ? (
        <div className="border-b border-slate-100 px-5 py-3">
          <ErrorBanner message={`Страница приложения: ${page.error}`} />
        </div>
      ) : null}

      {notSynced ? (
        <p className="border-b border-amber-100 bg-amber-50 px-5 py-3 text-sm font-medium text-amber-900" role="status">
          Показы, просмотры и установки со страницы ещё не загружены из магазинов. Они появятся после первой синхронизации.
        </p>
      ) : null}

      <div className="overflow-x-auto" tabIndex={0} aria-label="Страница приложения: итого за период по магазинам">
        <table className="w-full min-w-[20rem] text-sm">
          <thead>
            <tr className="border-b border-slate-100">
              <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-5">За период</th>
              {STORES.map((store) => (
                <th key={store} scope="col" className={TH}>{STORE_LABELS[store]}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {STORE_PAGE_FIGURES.map((meta) => (
              <tr key={meta.key}>
                <th scope="row" className="px-4 py-2 text-left font-medium text-slate-800 sm:px-5">
                  <span className="inline-flex items-center gap-1">
                    {meta.label}
                    <MetricInfoPopover label={meta.label}>{meta.info}</MetricInfoPopover>
                  </span>
                </th>
                {STORES.map((store) => (
                  <td key={store} className={`${TD} text-base font-semibold text-slate-950`}>
                    {firstLoad || !data ? <Skeleton className="ml-auto h-5 w-16" /> : <Figure meta={meta} store={store} figures={data.totals[store]} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {rows.length > 0 && data ? (
        <div className={`max-h-[22rem] overflow-auto border-t border-slate-100 transition-opacity ${page.stale ? "opacity-50" : ""}`} tabIndex={0} aria-label="Страница приложения по периодам">
          <table className="w-full min-w-[46rem] text-sm">
            <thead>
              <tr className="border-b border-slate-100">
                <th scope="col" rowSpan={2} className="sticky left-0 top-0 z-20 bg-white px-3 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:px-4">Период</th>
                {STORES.map((store) => (
                  <th key={store} scope="colgroup" colSpan={STORE_PAGE_FIGURES.length} className="sticky top-0 z-10 border-l border-slate-100 bg-white px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide text-slate-700">
                    {STORE_LABELS[store]}
                  </th>
                ))}
              </tr>
              <tr className="border-b border-slate-100">
                {STORES.flatMap((store) =>
                  STORE_PAGE_FIGURES.map((meta) => (
                    <th key={`${store}-${meta.key}`} scope="col" className={`${TH_PERIOD} sticky top-[2.25rem] z-10 bg-white ${meta.key === "impressions" ? "border-l border-slate-100" : ""}`}>
                      {PERIOD_TITLES[store][meta.key]}
                    </th>
                  )),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...rows].reverse().map((row) => {
                const { main, year } = formatPeriod(row.period_start, row.period_end, groupBy);
                return (
                  <tr key={row.period_start} className="group hover:bg-slate-50">
                    <th scope="row" className="sticky left-0 whitespace-nowrap bg-white px-3 py-3 text-left font-normal group-hover:bg-slate-50 sm:px-4">
                      <span className="text-sm font-medium text-slate-800">{main}</span>
                      <span className="ml-2 text-xs text-slate-400">{year}</span>
                      {row.in_progress ? (
                        <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">идёт</span>
                      ) : null}
                    </th>
                    {STORES.flatMap((store) =>
                      STORE_PAGE_FIGURES.map((meta) => (
                        <td key={`${store}-${meta.key}`} className={`${TD_PERIOD} ${meta.key === "impressions" ? "border-l border-slate-100" : ""}`}>
                          <Figure meta={meta} store={store} figures={row[store]} />
                        </td>
                      )),
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : firstLoad ? (
        <div className="border-t border-slate-100 px-5 py-6" aria-hidden="true">
          <Skeleton className="h-40 w-full" />
        </div>
      ) : page.error ? null : (
        <p className="border-t border-slate-100 px-5 py-8 text-center text-sm text-slate-500">За выбранный период данных нет.</p>
      )}

      <details className="border-t border-slate-100 px-5 py-3 sm:px-6">
        <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-700">Как считается</summary>
        <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-500">
          {STORE_PAGE_FIGURES.map((meta) => (
            <p key={meta.key}>
              <span className="font-medium text-slate-600">{meta.label}.</span> {meta.info}
            </p>
          ))}
          <p>
            «нет» значит, что магазин такую цифру не отдаёт; прочерк «—» — что цифра есть, но за этот период её ещё не загрузили.
            Google присылает данные страницы с задержкой около 5 дней, поэтому у последних периодов Google прочерки.
            Страна — страна магазина, как в блоке «Скачивания и удаления».
            {data?.stores_synced_at ? ` Загружено ${formatShortDateTime(data.stores_synced_at)}.` : ""}
          </p>
        </div>
      </details>
    </Card>
  );
}

