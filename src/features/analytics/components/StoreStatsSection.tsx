"use client";

import { ReactNode, useMemo, useState } from "react";

import { Skeleton } from "@/features/common/components/ui/Skeleton";
import {
  downloadCsv,
  formatFullDate,
  formatNumber,
  formatPeriod,
  formatPeriodPlain,
  formatShortDateTime,
} from "../app-metrics-format";
import { useAppMetricsStoreStats } from "../hooks";
import { DateRange } from "../period";
import {
  STORE_GROUP_TITLES,
  STORE_OPTIONS,
  STORE_TITLES,
  StoreFigures,
  EMPTY_STORE_CELL,
  figureFrom,
  figurePartial,
  downloadsThrough,
  pickCell,
  trimLeadingEmpty,
} from "../store-stats-data";
import { AnalyticsCountry, AppMetricsGroupBy, AppMetricsQuery, StoreSelection, StoreStatsCell } from "../types";
import { ErrorBanner } from "./error-banner";
import { MetricInfoPopover } from "./MetricInfoPopover";
import { Segmented } from "./Segmented";
import { StoreStatsChart } from "./StoreStatsChart";

type StoreStatsSectionProps = {
  range: DateRange;
  groupBy: AppMetricsGroupBy;
  onGroupByChange: (groupBy: AppMetricsGroupBy) => void;
  /** The page's country switch: the country of the store the app was downloaded from; «all» is every country. */
  country: AnalyticsCountry;
};

const COUNTRY_TITLES: Record<AnalyticsCountry, string> = { kz: "Казахстан", uz: "Узбекистан", all: "все страны" };

const GROUPS: { value: AppMetricsGroupBy; label: string }[] = [
  { value: "day", label: "Дни" },
  { value: "week", label: "Недели" },
  { value: "month", label: "Месяцы" },
];

const TH = "sticky top-0 z-10 bg-white px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-5";
const TD = "px-4 py-3 text-right tabular-nums text-slate-700 sm:px-5";

const count = (value: number | null): string => (value === null ? "—" : formatNumber(value));

const DOWNLOADS_INFO: Record<StoreSelection, string> = {
  all: "Сумма двух магазинов. App Store — первые загрузки (отчёт Apple «Загрузки приложения»), Google Play — устройства, на которые приложение установили за день (отчёт Google «Установки»). Магазины считают по-разному, поэтому сумма — ориентир.",
  app_store: "Сколько раз приложение впервые скачали из App Store — «Первые загрузки» в App Store Connect (отчёт Apple «Загрузки приложения»), дни по времени Apple. За дни, которых в этом отчёте ещё нет, берутся «Продажи и тренды»: цифры совпадают с точностью до единиц.",
  google_play: "На сколько устройств за день установили приложение из Google Play (отчёт Google «Установки», колонка «Daily Device Installs»).",
};

/** Shown for one store at a time: Apple and Google count repeat downloads by different rules. */
const TOTAL_INFO: Record<Exclude<StoreSelection, "all">, string> = {
  app_store:
    "Первые и повторные загрузки вместе — «Все загрузки» в App Store Connect (отчёт Apple «Загрузки приложения»). Восстановления приложения на новом устройстве и обновления Apple сюда не включает. Отчёт есть не с начала времён: см. сноску под таблицей.",
  google_play:
    "Все установки из Google Play за день: новые устройства плюс повторные установки, например после удаления приложения (отчёт Google «Установки», колонка «Install events»). Google считает по устройствам, Apple — по Apple ID, поэтому у двух магазинов цифры близки по смыслу, но не по правилам. Повторные установки есть не за все дни: см. сноску под таблицей.",
};

const DELETIONS_INFO: Record<StoreSelection, string> = {
  all: "Сумма двух магазинов. У App Store это только пользователи, которые разрешили делиться данными об использовании, у Google Play — пользователи, удалившие приложение за день. Сумма — ориентир, точнее смотреть по каждому магазину.",
  app_store: "Apple присылает удаления только по пользователям, которые разрешили делиться данными об использовании, поэтому настоящих удалений больше. Отчёт есть не с начала времён: см. сноску под таблицей.",
  google_play: "Сколько пользователей удалили приложение за день (отчёт Google «Установки», колонка «Daily User Uninstalls»).",
};

function KpiTile({ label, value, hint, info, loading }: { label: string; value: string; hint: string; info?: ReactNode; loading: boolean }) {
  return (
    <div className="min-w-0 bg-white px-4 py-4 sm:px-5 sm:py-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        {info ? <MetricInfoPopover label={label}>{info}</MetricInfoPopover> : null}
      </div>
      {loading ? (
        <>
          <Skeleton className="mt-2 h-8 w-24" />
          <Skeleton className="mt-2 h-3.5 w-32" />
        </>
      ) : (
        <>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{value}</p>
          <p className="mt-1 text-sm leading-5 text-slate-500">{hint}</p>
        </>
      )}
    </div>
  );
}

export function StoreStatsSection({ range, groupBy, onGroupByChange, country }: StoreStatsSectionProps) {
  const [store, setStore] = useState<StoreSelection>("all");
  const query: AppMetricsQuery = { groupBy, startDate: range.start, endDate: range.end, country };
  const stats = useAppMetricsStoreStats(query);
  const data = stats.data;

  const rows = useMemo(() => trimLeadingEmpty(data?.rows ?? [], store), [data, store]);
  const totals: StoreFigures | null = data ? pickCell(data.totals, store) : null;
  const appStoreTotals = data ? pickCell(data.totals, "app_store") : null;
  const googleTotals = data ? pickCell(data.totals, "google_play") : null;
  const coverage = data?.coverage;
  const through = downloadsThrough(coverage, store);
  const totalFrom = figureFrom("total", coverage, store);
  const totalsSpan = data ? { ...data.totals, period_start: range.start, period_end: range.end } : null;
  const totalPartial = totalsSpan ? figurePartial("total", totalsSpan, coverage, store) : false;
  // Downloads are known but the store's repeat downloads are not: the total cannot be told, it is not a zero.
  const totalUnknown = totals !== null && totals.downloads !== null && totals.total === null;
  const showTotal = store !== "all";
  const repeatName = store === "google_play" ? "повторные установки Google" : "повторные скачивания Apple";
  const googleCoverage = coverage?.google_play;
  // Google's repeat installs are saved from the day the install events were first read; before that there is no total.
  const googleTotalLate = store === "google_play" && !!googleCoverage && (!googleCoverage.total_from || googleCoverage.total_from > (googleCoverage.downloads_from ?? ""));
  const firstLoad = stats.loading && data === null;
  const notSynced = data !== null && data.stores_synced_at === null;
  // An older backend ignores the country and answers with the totals of all countries, without a `country` field.
  const countryUnsupported = data !== null && country !== "all" && data.country === undefined;
  // A single store with no saved day at all: it is not connected yet or has not been loaded.
  const storeEmpty = data !== null && store !== "all" && !coverage?.[store]?.downloads_from && !coverage?.[store]?.deletions_from;
  const rangeText = `${formatFullDate(range.start)} – ${formatFullDate(range.end)}`;
  const summary = `Скачивания и удаления приложения, ${STORE_TITLES[store]}, ${COUNTRY_TITLES[country]}, ${STORE_GROUP_TITLES[groupBy]}, ${rangeText}`;
  const split = (pick: (figures: StoreFigures) => number | null): string =>
    appStoreTotals && googleTotals ? `App Store ${count(pick(appStoreTotals))} · Google Play ${count(pick(googleTotals))}` : "";

  function exportCsv() {
    if (!data) return;
    // The file always has both stores side by side, whatever the page shows.
    const line = (label: string, apple: StoreStatsCell, google: StoreStatsCell) => {
      const source = { app_store: apple, google_play: google };
      const both = pickCell(source, "all");
      return [
        label,
        apple.downloads ?? "",
        pickCell(source, "app_store").total ?? "",
        google.downloads ?? "",
        pickCell(source, "google_play").total ?? "",
        both.downloads ?? "",
        apple.deletions ?? "",
        google.deletions ?? "",
        both.deletions ?? "",
      ];
    };
    const empty: StoreStatsCell = EMPTY_STORE_CELL;
    downloadCsv(`store-stats-${country}-${groupBy}-${range.start}-${range.end}.csv`, [
      [
        "Период",
        "Новые скачивания App Store",
        "Общие скачивания App Store",
        "Новые скачивания Google Play",
        "Общие скачивания Google Play",
        "Новые скачивания обоих магазинов",
        "Удаления App Store",
        "Удаления Google Play",
        "Удаления всего",
      ],
      ...[...rows].reverse().map((row) => line(formatPeriodPlain(row.period_start, row.period_end, groupBy), row.app_store, row.google_play ?? empty)),
      line("Итого", data.totals.app_store ?? empty, data.totals.google_play ?? empty),
    ]);
  }

  return (
    <div className="space-y-5">
      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-busy={stats.loading}>
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h3 className="text-base font-semibold text-slate-950">
              {STORE_TITLES[store]} · {STORE_GROUP_TITLES[groupBy]}
              {country !== "all" && !countryUnsupported ? ` · ${COUNTRY_TITLES[country]}` : ""}
            </h3>
            <p className="mt-0.5 text-sm text-slate-500">
              {rangeText}
              {through ? ` · данные по ${formatFullDate(through)}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented options={STORE_OPTIONS} value={store} onChange={setStore} label="Магазин" hideLabel />
            <Segmented options={GROUPS} value={groupBy} onChange={onGroupByChange} label="Шаг графика" hideLabel />
            <button
              type="button"
              onClick={stats.reload}
              disabled={stats.loading}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <svg aria-hidden="true" className={`h-4 w-4 ${stats.loading ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M20 11a8 8 0 10-2.34 5.66" strokeLinecap="round" />
                <path d="M20 5v6h-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Обновить
            </button>
          </div>
        </div>

        {stats.error ? (
          <div className="border-b border-slate-100 px-5 py-3">
            <ErrorBanner message={`Скачивания: ${stats.error}`} />
          </div>
        ) : null}

        {notSynced ? (
          <p className="border-b border-amber-100 bg-amber-50 px-5 py-3 text-sm font-medium text-amber-900" role="status">
            Данные из магазинов ещё не загружены. Они появятся после первой синхронизации (она запускается автоматически каждые 3 часа).
          </p>
        ) : null}

        {countryUnsupported ? (
          <p className="border-b border-amber-100 bg-amber-50 px-5 py-3 text-sm font-medium text-amber-900" role="status">
            Сервер ещё не делит скачивания по странам: показаны цифры по всем странам.
          </p>
        ) : null}

        {storeEmpty && !notSynced ? (
          <p className="border-b border-amber-100 bg-amber-50 px-5 py-3 text-sm font-medium text-amber-900" role="status">
            Данных из {STORE_TITLES[store]} пока нет: магазин ещё не подключён или данные не загружены.
          </p>
        ) : null}

        <div className={`grid grid-cols-1 gap-px border-b border-slate-100 bg-slate-100 ${showTotal ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
          <KpiTile
            loading={firstLoad}
            label="Новые скачивания"
            value={totals ? count(totals.downloads) : "—"}
            hint={store === "all" ? split((cell) => cell.downloads) : store === "app_store" ? "первые установки из App Store" : "установки на устройства"}
            info={DOWNLOADS_INFO[store]}
          />
          {showTotal ? (
            <KpiTile
              loading={firstLoad}
              label="Общие скачивания"
              value={totals ? `${count(totals.total)}${totalPartial ? "*" : ""}` : "—"}
              hint={
                totalUnknown || totalPartial
                  ? totalFrom
                    ? `${repeatName} есть с ${formatFullDate(totalFrom)}`
                    : `${repeatName} ещё не загружены`
                  : store === "google_play"
                    ? "новые устройства и повторные установки"
                    : "первые и повторные скачивания"
              }
              info={TOTAL_INFO[store]}
            />
          ) : null}
          <KpiTile
            loading={firstLoad}
            label="Удаления"
            value={totals ? count(totals.deletions) : "—"}
            hint={store === "all" ? split((cell) => cell.deletions) : store === "app_store" ? "только пользователи с общим доступом к данным" : "пользователи, удалившие приложение"}
            info={DELETIONS_INFO[store]}
          />
        </div>

        {firstLoad ? (
          <div className="px-5 py-6" aria-hidden="true">
            <Skeleton className="h-[340px] w-full" />
          </div>
        ) : rows.length > 0 ? (
          <StoreStatsChart rows={rows} store={store} coverage={coverage} groupBy={groupBy} stale={stats.stale} summary={summary} />
        ) : stats.error ? null : (
          <p className="px-5 py-12 text-center text-sm text-slate-500">За выбранный период данных нет.</p>
        )}
      </article>

      {data && rows.length > 0 ? (
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-busy={stats.loading}>
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <h3 className="text-base font-semibold text-slate-950">По периодам</h3>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex h-11 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Скачать CSV
            </button>
          </div>
          <div className={`max-h-[22rem] overflow-auto transition-opacity ${stats.stale ? "opacity-50" : ""}`} tabIndex={0} aria-label="Скачивания и удаления по периодам">
            <table className="w-full min-w-[34rem] text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  <th scope="col" className="sticky left-0 top-0 z-20 bg-white px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-5">Период</th>
                  <th scope="col" className={TH}>Новые скачивания</th>
                  {showTotal ? <th scope="col" className={TH}>Общие скачивания</th> : null}
                  <th scope="col" className={TH}>Удаления</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...rows].reverse().map((row) => {
                  const { main, year } = formatPeriod(row.period_start, row.period_end, groupBy);
                  const partialDeletions = figurePartial("deletions", row, coverage, store);
                  const partialTotal = figurePartial("total", row, coverage, store);
                  const cell = pickCell(row, store);
                  return (
                    <tr key={row.period_start} className="group hover:bg-slate-50">
                      <th scope="row" className="sticky left-0 whitespace-nowrap bg-white px-4 py-3 text-left font-normal group-hover:bg-slate-50 sm:px-5">
                        <span className="text-sm font-medium text-slate-800">{main}</span>
                        <span className="ml-2 text-xs text-slate-400">{year}</span>
                        {row.in_progress ? (
                          <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">идёт</span>
                        ) : null}
                      </th>
                      <td className={TD}>{count(cell.downloads)}</td>
                      {showTotal ? (
                        <td className={TD} title={partialTotal ? "Общие скачивания есть не за весь период" : undefined}>
                          {count(cell.total)}
                          {partialTotal ? <span aria-label="неполный период">*</span> : null}
                        </td>
                      ) : null}
                      <td className={TD} title={partialDeletions ? "Удаления есть не за весь период" : undefined}>
                        {count(cell.deletions)}
                        {partialDeletions ? <span aria-label="неполный период">*</span> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="sticky bottom-0 border-t border-slate-200 bg-slate-50 font-semibold text-slate-900">
                  <th scope="row" className="sticky left-0 bg-slate-50 px-4 py-3 text-left sm:px-5">Итого</th>
                  <td className={TD}>{totals ? count(totals.downloads) : "—"}</td>
                  {showTotal ? (
                    <td className={TD}>
                      {totals ? count(totals.total) : "—"}
                      {totalPartial ? <span aria-label="неполный период">*</span> : null}
                    </td>
                  ) : null}
                  <td className={TD}>{totals ? count(totals.deletions) : "—"}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <details className="group border-t border-slate-100 px-5 py-3 sm:px-6">
            <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-700">Как считается</summary>
            <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-500">
              {store !== "google_play" ? (
                <>
                  <p>
                    App Store: скачивания — «Первые загрузки»{store === "app_store" ? ", общие скачивания — «Все загрузки» (первые вместе с повторными)" : ""}, как в App Store Connect → Аналитика. Источник — отчёт Apple «Загрузки приложения»; восстановления приложения на новом устройстве и обновления в него не входят. Дни считаются по времени Apple (тихоокеанское), поэтому граница суток отличается от алматинской.
                  </p>
                  {store === "app_store" ? (
                    <p>
                      {coverage?.app_store.total_from
                        ? `Этот отчёт есть с ${formatFullDate(coverage.app_store.total_from)}. За более ранние дни скачивания взяты из отчёта «Продажи и тренды» (расхождение с App Store Connect — единицы), а общих скачиваний нет; период, в который попала эта дата, помечен звёздочкой и посчитан не полностью.`
                        : "Отчёт Apple «Загрузки приложения» ещё не загружен: пока скачивания взяты из отчёта «Продажи и тренды», а общих скачиваний нет."}
                    </p>
                  ) : null}
                  <p>
                    App Store: удаления — отчёт Apple «Установки и удаления».
                    {coverage?.app_store.deletions_from ? ` В нём данные есть с ${formatFullDate(coverage.app_store.deletions_from)}; период, в который эта дата попала, помечен звёздочкой и посчитан не полностью.` : ""}
                    {" "}Apple присылает только пользователей, которые разрешили делиться данными об использовании, поэтому реальных удалений больше.
                  </p>
                </>
              ) : null}
              {store !== "app_store" ? (
                <p>
                  Google Play: скачивания — число устройств, на которые приложение установили за день{store === "google_play" ? ", общие скачивания — все установки за день, новые и повторные (колонка «Install events»: переустановки, например после удаления приложения, считаются отдельно от новых устройств)" : ""}, удаления — число пользователей, удаливших его за день (помесячные отчёты Google «Установки»).
                  Дни считаются по датам отчёта Google, а не по алматинским суткам.
                </p>
              ) : null}
              {googleTotalLate ? (
                <p>
                  {googleCoverage?.total_from
                    ? `Повторные установки Google загружены с ${formatFullDate(googleCoverage.total_from)}; за более ранние дни общих скачиваний нет, а период, в который попала эта дата, помечен звёздочкой и посчитан не полностью.`
                    : "Повторные установки Google ещё не загружены: пока есть только новые устройства, а общих скачиваний нет."}
                </p>
              ) : null}
              {store === "all" ? (
                <p>
                  «Все магазины» — сумма двух магазинов. Они считают по-разному (см. выше), поэтому сумму стоит читать как ориентир, а точные цифры смотреть по каждому магазину отдельно.
                  «Общие скачивания» здесь не показаны: Apple считает повторные загрузки по Apple ID, а Google — по устройствам, поэтому сумма была бы несравнимой. Они видны в режимах App Store и Google Play.
                </p>
              ) : null}
              <p>
                Страна — это страна магазина, из которого скачали приложение (у Apple — «территория» App Store, у Google — страна Google Play), а не страна гостя.
                «Обе страны» — все страны подряд, как в консолях магазинов: сюда входят и Россия, США и другие, поэтому Казахстан и Узбекистан вместе дают чуть меньше, чем «Обе страны».
              </p>
              <p>Последние 1–2 дня магазины присылают с задержкой и потом уточняют, поэтому текущий период всегда неполный.
                {data.stores_synced_at ? ` Загружено ${formatShortDateTime(data.stores_synced_at)}.` : ""}
              </p>
            </div>
          </details>
        </article>
      ) : null}
    </div>
  );
}
