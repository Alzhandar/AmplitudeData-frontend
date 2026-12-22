"use client";

import { ReactNode } from "react";

import { Skeleton } from "@/features/common/components/ui/Skeleton";
import { formatFullDate, formatNumber, formatShortDate, formatShortDateTime } from "../app-metrics-format";
import { useAppMetricsStoreQuality } from "../hooks";
import { DateRange } from "../period";
import { NO_FIGURE, STORE_LABELS } from "../store-page-data";
import { AnalyticsCountry, AppMetricsQuery, StoreCrashVersion, StoreKey, StoreRating } from "../types";
import { ErrorBanner } from "./error-banner";
import { MetricInfoPopover } from "./MetricInfoPopover";

type StoreQualitySectionProps = {
  range: DateRange;
  country: AnalyticsCountry;
};

const STORES: StoreKey[] = ["app_store", "google_play"];
const COUNTRY_TITLES: Record<AnalyticsCountry, string> = { kz: "Казахстан", uz: "Узбекистан", all: "все страны" };

const TH = "px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-5";
const TD = "px-4 py-2.5 text-right tabular-nums text-slate-700 sm:px-5";

const RATING_INFO = {
  average:
    "Средняя оценка приложения в магазине на конец выбранного периода. Google Play присылает её каждый день, по странам тоже. Apple среднюю оценку через доступ для разработчиков не отдаёт — её видно только в App Store Connect.",
  count:
    "Сколько всего людей оценили приложение. Ни Apple, ни Google в данных для разработчиков общее число оценок не дают — только среднюю (Google) или отдельные отзывы.",
} as const;

const CRASH_INFO: Record<StoreKey, string> = {
  app_store:
    "Отчёт Apple «Сбои приложения». Apple присылает его только по пользователям, которые разрешили делиться диагностикой, и по версии приложения; данных там почти нет, поэтому настоящих сбоев больше. Зависания Apple отдельно не считает.",
  google_play:
    "Отчёт Google «Сбои и ANR». Версия — номер сборки (например 85), а не номер версии из магазина (2.0.13); соответствие смотрите в Google Play Console. ANR — приложение перестало отвечать. Данные по странам Google не делит.",
};

function RatingValue({ rating, loading }: { rating: StoreRating | null; loading: boolean }) {
  if (loading) return <Skeleton className="ml-auto h-6 w-16" />;
  if (!rating) return <span className="text-slate-400">{NO_FIGURE}</span>;
  const change = rating.change;
  return (
    <span className="inline-flex flex-col items-end">
      <span className="text-lg font-semibold text-slate-950">{rating.average.toFixed(2).replace(".", ",")}</span>
      <span className="text-xs font-normal text-slate-500">
        на {formatShortDate(rating.as_of)}
        {change !== null && change !== 0 ? (
          <span className={change > 0 ? "ml-1 text-emerald-700" : "ml-1 text-rose-700"}>
            {change > 0 ? "+" : "−"}
            {Math.abs(change).toFixed(2).replace(".", ",")}
          </span>
        ) : null}
        {change === 0 ? <span className="ml-1">без изменений</span> : null}
      </span>
    </span>
  );
}

function CrashTable({ store, versions, through, loading }: { store: StoreKey; versions: StoreCrashVersion[]; through: string | null; loading: boolean }) {
  const google = store === "google_play";
  const versionTitle = google ? "Сборка" : "Версия";
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
        <h4 className="text-sm font-semibold text-slate-900">{STORE_LABELS[store]}</h4>
        <MetricInfoPopover label={`Сбои, ${STORE_LABELS[store]}`}>{CRASH_INFO[store]}</MetricInfoPopover>
      </div>
      {loading ? (
        <div className="px-5 py-4" aria-hidden="true">
          <Skeleton className="h-24 w-full" />
        </div>
      ) : versions.length === 0 ? (
        <p className="px-5 py-6 text-sm text-slate-500">
          {through
            ? `За выбранный период сбоев нет. Последние данные магазина — за ${formatFullDate(through)}.`
            : "Магазин пока не прислал данных о сбоях."}
          {store === "app_store" ? " Apple присылает сбои только от пользователей, разрешивших делиться диагностикой, поэтому данных почти нет." : ""}
        </p>
      ) : (
        <div className="max-h-72 overflow-auto" tabIndex={0} aria-label={`Сбои по версиям, ${STORE_LABELS[store]}`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100">
                <th scope="col" className="sticky top-0 bg-white px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-5">{versionTitle}</th>
                <th scope="col" className={`${TH} sticky top-0 bg-white`}>Сбои</th>
                <th scope="col" className={`${TH} sticky top-0 bg-white`}>Зависания</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {versions.map((item) => (
                <tr key={item.version}>
                  <th scope="row" className="px-4 py-2.5 text-left font-medium text-slate-800 sm:px-5">
                    {item.version}
                    <span className="ml-2 text-xs font-normal text-slate-400">
                      {formatShortDate(item.first_date)}
                      {item.last_date !== item.first_date ? `–${formatShortDate(item.last_date)}` : ""}
                    </span>
                  </th>
                  <td className={TD}>{formatNumber(item.crashes)}</td>
                  <td className={TD}>{item.anrs === null ? <span className="text-slate-400">{NO_FIGURE}</span> : formatNumber(item.anrs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Card({ children, busy }: { children: ReactNode; busy: boolean }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-busy={busy}>
      {children}
    </article>
  );
}

export function StoreQualitySection({ range, country }: StoreQualitySectionProps) {
  // The step is not used: ratings are read as of the end of the period and crashes are added up over it.
  const query: AppMetricsQuery = { groupBy: "week", startDate: range.start, endDate: range.end, country };
  const quality = useAppMetricsStoreQuality(query);
  const data = quality.data;
  const firstLoad = quality.loading && data === null;
  const rangeText = `${formatFullDate(range.start)} – ${formatFullDate(range.end)}`;

  return (
    <Card busy={quality.loading}>
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h3 className="text-base font-semibold text-slate-950">Оценки и сбои</h3>
          <p className="mt-0.5 text-sm text-slate-500">
            {rangeText}
            {country !== "all" ? ` · оценки: ${COUNTRY_TITLES[country]}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={quality.reload}
          disabled={quality.loading}
          className="inline-flex h-11 items-center self-start rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:self-auto"
        >
          Обновить
        </button>
      </div>

      {quality.error ? (
        <div className="border-b border-slate-100 px-5 py-3">
          <ErrorBanner message={`Оценки и сбои: ${quality.error}`} />
        </div>
      ) : null}

      <div className={`overflow-x-auto transition-opacity ${quality.stale ? "opacity-50" : ""}`} tabIndex={0} aria-label="Оценки приложения по магазинам">
        <table className="w-full min-w-[20rem] text-sm">
          <thead>
            <tr className="border-b border-slate-100">
              <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-5">Оценки</th>
              {STORES.map((store) => (
                <th key={store} scope="col" className={TH}>{STORE_LABELS[store]}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <th scope="row" className="px-4 py-2 text-left font-medium text-slate-800 sm:px-5">
                <span className="inline-flex items-center gap-1">
                  Средняя оценка
                  <MetricInfoPopover label="Средняя оценка">{RATING_INFO.average}</MetricInfoPopover>
                </span>
              </th>
              {STORES.map((store) => (
                <td key={store} className={TD}>
                  <RatingValue rating={data?.ratings[store] ?? null} loading={firstLoad} />
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className="px-4 py-2 text-left font-medium text-slate-800 sm:px-5">
                <span className="inline-flex items-center gap-1">
                  Число оценок
                  <MetricInfoPopover label="Число оценок">{RATING_INFO.count}</MetricInfoPopover>
                </span>
              </th>
              {STORES.map((store) => (
                <td key={store} className={`${TD} text-slate-400`}>{NO_FIGURE}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <div className={`grid grid-cols-1 divide-y divide-slate-100 border-t border-slate-100 lg:grid-cols-2 lg:divide-x lg:divide-y-0 ${quality.stale ? "opacity-50" : ""}`}>
        {STORES.map((store) => (
          <CrashTable
            key={store}
            store={store}
            versions={data?.crashes[store] ?? []}
            through={data?.crashes_through[store] ?? null}
            loading={firstLoad}
          />
        ))}
      </div>

      <details className="border-t border-slate-100 px-5 py-3 sm:px-6">
        <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-700">Как считается</summary>
        <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-500">
          <p>
            Средняя оценка — на последний день периода, у которого магазин прислал значение; рядом изменение с последнего дня перед периодом. У Google оценки есть по странам (Казахстан, Узбекистан) и в целом.
            Apple среднюю оценку и число оценок для разработчиков не отдаёт, у Google числа оценок тоже нет — поэтому «нет».
          </p>
          <p>
            Сбои сложены за выбранный период отдельно по каждой версии. Страна на них не влияет: магазины не делят сбои по странам.
            У Google версия — номер сборки, у Apple — версия приложения; сравнивать версии двух магазинов между собой нельзя.
            Данные Google приходят с задержкой около 2 дней.
            {data?.stores_synced_at ? ` Загружено ${formatShortDateTime(data.stores_synced_at)}.` : ""}
          </p>
        </div>
      </details>
    </Card>
  );
}
