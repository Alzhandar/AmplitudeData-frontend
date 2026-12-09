"use client";

import { ReactNode, useMemo } from "react";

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
import { STORE_GROUP_TITLES, deletionsPartial, trimLeadingEmpty } from "../store-stats-data";
import { AppMetricsGroupBy, AppMetricsQuery, StoreStatsCell } from "../types";
import { ErrorBanner } from "./error-banner";
import { MetricInfoPopover } from "./MetricInfoPopover";
import { Segmented } from "./Segmented";
import { StoreStatsChart } from "./StoreStatsChart";

type StoreStatsSectionProps = {
  range: DateRange;
  groupBy: AppMetricsGroupBy;
  onGroupByChange: (groupBy: AppMetricsGroupBy) => void;
};

const GROUPS: { value: AppMetricsGroupBy; label: string }[] = [
  { value: "day", label: "Дни" },
  { value: "week", label: "Недели" },
  { value: "month", label: "Месяцы" },
];

const TH = "sticky top-0 z-10 bg-white px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-5";
const TD = "px-4 py-3 text-right tabular-nums text-slate-700 sm:px-5";

const count = (value: number | null): string => (value === null ? "—" : formatNumber(value));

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

export function StoreStatsSection({ range, groupBy, onGroupByChange }: StoreStatsSectionProps) {
  const query: AppMetricsQuery = { groupBy, startDate: range.start, endDate: range.end };
  const stats = useAppMetricsStoreStats(query);
  const data = stats.data;

  const rows = useMemo(() => trimLeadingEmpty(data?.rows ?? []), [data]);
  const totals: StoreStatsCell | null = data ? data.totals.app_store : null;
  const coverage = data?.coverage.app_store;
  const firstLoad = stats.loading && data === null;
  const notSynced = data !== null && data.stores_synced_at === null;
  const rangeText = `${formatFullDate(range.start)} – ${formatFullDate(range.end)}`;
  const summary = `Скачивания и удаления приложения в App Store ${STORE_GROUP_TITLES[groupBy]}, ${rangeText}`;

  function exportCsv() {
    if (!data) return;
    downloadCsv(`store-stats-${groupBy}-${range.start}-${range.end}.csv`, [
      ["Период", "Скачивания", "Повторные скачивания", "Удаления"],
      ...[...rows].reverse().map((row) => [
        formatPeriodPlain(row.period_start, row.period_end, groupBy),
        row.app_store.downloads ?? "",
        row.app_store.redownloads ?? "",
        row.app_store.deletions ?? "",
      ]),
      ["Итого", totals?.downloads ?? "", totals?.redownloads ?? "", totals?.deletions ?? ""],
    ]);
  }

  return (
    <div className="space-y-5">
      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-busy={stats.loading}>
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h3 className="text-base font-semibold text-slate-950">App Store · {STORE_GROUP_TITLES[groupBy]}</h3>
            <p className="mt-0.5 text-sm text-slate-500">
              {rangeText}
              {coverage?.downloads_through ? ` · данные по ${formatFullDate(coverage.downloads_through)}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
            Данные из App Store ещё не загружены. Они появятся после первой синхронизации (она запускается автоматически каждые 3 часа).
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-px border-b border-slate-100 bg-slate-100 sm:grid-cols-3">
          <KpiTile
            loading={firstLoad}
            label="Скачивания"
            value={totals ? count(totals.downloads) : "—"}
            hint="первые установки из App Store"
            info="Сколько раз приложение впервые скачали из App Store. Данные Apple («Продажи и тренды»), дни по времени Apple."
          />
          <KpiTile
            loading={firstLoad}
            label="Повторные скачивания"
            value={totals ? count(totals.redownloads) : "—"}
            hint="переустановки и восстановления"
            info="Приложение скачали снова на устройстве или аккаунте, где оно уже было."
          />
          <KpiTile
            loading={firstLoad}
            label="Удаления"
            value={totals ? count(totals.deletions) : "—"}
            hint="только пользователи с общим доступом к данным"
            info="Apple присылает удаления только по пользователям, которые разрешили делиться данными об использовании, поэтому настоящих удалений больше. Отчёт есть не с начала времён: см. сноску под таблицей."
          />
        </div>

        {firstLoad ? (
          <div className="px-5 py-6" aria-hidden="true">
            <Skeleton className="h-[340px] w-full" />
          </div>
        ) : rows.length > 0 ? (
          <StoreStatsChart rows={rows} coverage={coverage} groupBy={groupBy} stale={stats.stale} summary={summary} />
        ) : stats.error ? null : (
          <p className="px-5 py-12 text-center text-sm text-slate-500">За выбранный период данных нет.</p>
        )}
        <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500 sm:px-6">Google Play пока не подключён: здесь только App Store.</p>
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
                  <th scope="col" className={TH}>Скачивания</th>
                  <th scope="col" className={TH}>Повторные</th>
                  <th scope="col" className={TH}>Удаления</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...rows].reverse().map((row) => {
                  const { main, year } = formatPeriod(row.period_start, row.period_end, groupBy);
                  const partialDeletions = deletionsPartial(row, coverage);
                  return (
                    <tr key={row.period_start} className="group hover:bg-slate-50">
                      <th scope="row" className="sticky left-0 whitespace-nowrap bg-white px-4 py-3 text-left font-normal group-hover:bg-slate-50 sm:px-5">
                        <span className="text-sm font-medium text-slate-800">{main}</span>
                        <span className="ml-2 text-xs text-slate-400">{year}</span>
                        {row.in_progress ? (
                          <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">идёт</span>
                        ) : null}
                      </th>
                      <td className={TD}>{count(row.app_store.downloads)}</td>
                      <td className={TD}>{count(row.app_store.redownloads)}</td>
                      <td className={TD} title={partialDeletions ? "Удаления есть не за весь период" : undefined}>
                        {count(row.app_store.deletions)}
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
                  <td className={TD}>{totals ? count(totals.redownloads) : "—"}</td>
                  <td className={TD}>{totals ? count(totals.deletions) : "—"}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <details className="group border-t border-slate-100 px-5 py-3 sm:px-6">
            <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-700">Как считается</summary>
            <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-500">
              <p>Скачивания и повторные скачивания — отчёт Apple «Продажи и тренды». Дни считаются по времени Apple (тихоокеанское), поэтому граница суток отличается от алматинской.</p>
              <p>
                Удаления — отчёт Apple «Установки и удаления».
                {coverage?.deletions_from ? ` В нём данные есть с ${formatFullDate(coverage.deletions_from)}; период, в который эта дата попала, помечен звёздочкой и посчитан не полностью.` : ""}
                {" "}Apple присылает только пользователей, которые разрешили делиться данными об использовании, поэтому реальных удалений больше.
              </p>
              <p>Последние 1–2 дня магазин присылает с задержкой и потом уточняет, поэтому текущий период всегда неполный.
                {data.stores_synced_at ? ` Загружено ${formatShortDateTime(data.stores_synced_at)}.` : ""}
              </p>
            </div>
          </details>
        </article>
      ) : null}
    </div>
  );
}
