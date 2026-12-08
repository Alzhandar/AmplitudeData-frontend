"use client";

import { ReactNode, useMemo, useState } from "react";

import { Skeleton } from "@/features/common/components/ui/Skeleton";
import { downloadCsv, formatFullDate, formatNumber, formatPercent, formatShortDateTime } from "../app-metrics-format";
import { EMPTY_STATS, buildCouponPoints, salesOfGroups, saleStats, sumStats } from "../coupons-data";
import { useAppMetricsCoupons } from "../hooks";
import { DateRange } from "../period";
import { AnalyticsCountry, AppMetricsGroupBy, AppMetricsQuery } from "../types";
import { CouponsChart } from "./CouponsChart";
import { CouponsTable } from "./CouponsTable";
import { ErrorBanner } from "./error-banner";
import { MetricInfoPopover } from "./MetricInfoPopover";
import { Segmented } from "./Segmented";

type CouponsSectionProps = {
  country: AnalyticsCountry;
  range: DateRange;
  groupBy: AppMetricsGroupBy;
  onGroupByChange: (groupBy: AppMetricsGroupBy) => void;
};

const STEPS: { value: AppMetricsGroupBy; label: string }[] = [
  { value: "day", label: "Дни" },
  { value: "week", label: "Недели" },
  { value: "month", label: "Месяцы" },
];

const COUNTRY_TITLES: Record<AnalyticsCountry, string> = { kz: "Казахстан", uz: "Узбекистан", all: "Обе страны" };
const GROUP_TITLES: Record<AppMetricsGroupBy, string> = { day: "по дням", week: "по неделям", month: "по месяцам" };

function KpiTile({ label, value, hint, title, loading }: { label: string; value: ReactNode; hint?: ReactNode; title?: string; loading: boolean }) {
  return (
    <div className="min-w-0 bg-white px-4 py-4 sm:px-5 sm:py-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        {title ? <MetricInfoPopover label={label}>{title}</MetricInfoPopover> : null}
      </div>
      {loading ? (
        <>
          <Skeleton className="mt-2 h-8 w-24" />
          <Skeleton className="mt-2 h-3.5 w-32" />
        </>
      ) : (
        <>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{value}</p>
          {hint ? <p className="mt-1 text-sm leading-5 text-slate-500">{hint}</p> : null}
        </>
      )}
    </div>
  );
}

export function CouponsSection({ country, range, groupBy, onGroupByChange }: CouponsSectionProps) {
  const query: AppMetricsQuery = { groupBy, startDate: range.start, endDate: range.end };
  const coupons = useAppMetricsCoupons(query);
  const data = coupons.data;
  const [picked, setPicked] = useState<Set<string> | null>(null);

  const defaults = useMemo(() => new Set((data?.groups ?? []).filter((group) => group.default_on).map((group) => group.key)), [data]);
  const selected = picked ?? defaults;

  const points = useMemo(() => buildCouponPoints(data, country, selected), [data, country, selected]);
  const stats = useMemo(() => (data ? saleStats(data, country) : {}), [data, country]);
  const sales = useMemo(() => (data ? salesOfGroups(data, selected) : []), [data, selected]);
  const total = useMemo(() => sumStats(sales.map((sale) => stats[String(sale.id)] ?? EMPTY_STATS)), [sales, stats]);

  const firstLoad = coupons.loading && data === null;
  const rangeText = `${formatFullDate(range.start)} – ${formatFullDate(range.end)}`;
  const hasPoints = points.some((point) => point.issued > 0 || point.used > 0);
  const summary = `Купоны, выданные и применённые ${GROUP_TITLES[groupBy]}, ${COUNTRY_TITLES[country]}, ${rangeText}`;

  function toggleGroup(key: string) {
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setPicked(next);
  }

  function exportCsv() {
    if (!data) return;
    const labels = Object.fromEntries(data.groups.map((group) => [group.key, group.label]));
    const lines = sales.map((sale) => {
      const own = stats[String(sale.id)] ?? EMPTY_STATS;
      return [labels[sale.group] ?? sale.group, sale.id, sale.name, own.issued, own.used, own.used_from_issued, own.active, own.expired];
    });
    downloadCsv(`coupons-${country}-${data.start_date}-${data.end_date}.csv`, [
      ["Группа", "Номер акции", "Акция", "Выдано", "Применено", "Из выданных применено", "Активно", "Истекло"],
      ...lines,
      ["Итого", "", "", total.issued, total.used, total.used_from_issued, total.active, total.expired],
    ]);
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-busy={coupons.loading} aria-label="Купоны по акциям">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h3 className="text-base font-semibold text-slate-950">Купоны по акциям</h3>
          <p className="mt-0.5 text-sm text-slate-500">
            {COUNTRY_TITLES[country]} · {rangeText}
          </p>
          {data ? <p className="mt-1 text-xs font-medium text-slate-500">Данные на {formatShortDateTime(data.generated_at)}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented options={STEPS} value={groupBy} onChange={onGroupByChange} label="Шаг графика купонов" hideLabel />
          <button
            type="button"
            onClick={coupons.reload}
            disabled={coupons.loading}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <svg aria-hidden="true" className={`h-4 w-4 ${coupons.loading ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M20 11a8 8 0 10-2.34 5.66" strokeLinecap="round" />
              <path d="M20 5v6h-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Обновить
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={data === null || sales.length === 0 || coupons.stale}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 19h14" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            CSV
          </button>
        </div>
      </div>

      {coupons.error ? (
        <div className="border-b border-slate-100 px-5 py-3">
          <ErrorBanner message={`Купоны: ${coupons.error}`} />
        </div>
      ) : null}

      {data ? (
        <details className="group border-b border-slate-100 px-5 py-3 sm:px-6">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 [&::-webkit-details-marker]:hidden">
            <span>Акции: выбрано {formatNumber(selected.size)} из {formatNumber(data.groups.length)}</span>
            <svg aria-hidden="true" className="h-4 w-4 shrink-0 transition group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m8 10 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </summary>
          <div role="group" aria-label="Какие акции показывать" className="mt-3 flex flex-wrap gap-2">
            {data.groups.map((group) => {
              const on = selected.has(group.key);
              const count = data.sales.filter((sale) => sale.group === group.key).length;
              return (
                <button
                  key={group.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleGroup(group.key)}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${on ? "border-indigo-200 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
                >
                  {group.label}
                  <span className={`text-xs font-normal ${on ? "text-indigo-500" : "text-slate-400"}`}>{count}</span>
                </button>
              );
            })}
          </div>
        </details>
      ) : null}

      <div className="grid grid-cols-2 gap-px border-b border-slate-100 bg-slate-100 lg:grid-cols-4">
        <KpiTile
          loading={firstLoad}
          label="Выдано"
          value={data ? formatNumber(total.issued) : "—"}
          hint="гостям за период"
          title="Купоны, закреплённые за гостем в выбранный период"
        />
        <KpiTile
          loading={firstLoad}
          label="Применено"
          value={data ? formatNumber(total.used) : "—"}
          hint="по дате применения"
          title="Применённые за период купоны, в том числе выданные раньше"
        />
        <KpiTile
          loading={firstLoad}
          label="Применено из выданных"
          value={data ? formatPercent(total.used_from_issued, total.issued) : "—"}
          hint={data ? `${formatNumber(total.used_from_issued)} из ${formatNumber(total.issued)}` : undefined}
          title="Какая часть выданных за период купонов уже применена"
        />
        <KpiTile
          loading={firstLoad}
          label="Активно"
          value={data ? formatNumber(total.active) : "—"}
          hint={data ? `истекло ${formatNumber(total.expired)}` : undefined}
          title="Выданные за период купоны, которые ещё не применены и срок которых не вышел"
        />
      </div>

      {firstLoad ? (
        <div className="space-y-3 px-5 py-6" aria-hidden="true">
          <Skeleton className="h-[320px] w-full" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
        </div>
      ) : data ? (
        <>
          {hasPoints ? (
            <CouponsChart points={points} groups={data.groups} groupBy={groupBy} stale={coupons.stale} summary={summary} fileStem={`coupons-${country}-${groupBy}-${range.start}-${range.end}`} />
          ) : (
            <p className="px-5 py-12 text-center text-sm text-slate-500">
              {selected.size === 0 ? "Выберите хотя бы одну группу акций." : "За выбранный период по этим акциям купонов нет."}
            </p>
          )}
          {sales.length > 0 ? (
            <div className="border-t border-slate-100">
              <CouponsTable groups={data.groups} sales={sales} stats={stats} stale={coupons.stale} />
              <p className="border-t border-slate-100 px-5 py-3 text-xs leading-relaxed text-slate-500">
                «Выдано» — купоны, закреплённые за гостем (или уже применённые), по дате выдачи. «Применено» — купоны, применённые в этот период, в том числе выданные раньше, поэтому
                оно может быть больше «Выдано». «Активно» и «Истекло» считаются по выданным за период купонам: не применены, срок не вышел или вышел. Дата применения — время
                применения, а если его нет, дата заказа, по которому купон погашен. Страна: по парку, где применён купон; пока купон не применён — по самой акции. Тестовые акции
                по умолчанию скрыты.
                {total.used_undated > 0
                  ? ` У ${formatNumber(total.used_undated)} применённых купонов нет ни времени применения, ни заказа: они учтены в «Применено из выданных», но не попали в «Применено».`
                  : ""}
              </p>
            </div>
          ) : null}
        </>
      ) : coupons.error ? null : (
        <p className="px-5 py-12 text-center text-sm text-slate-500">За выбранный период данных нет.</p>
      )}
    </article>
  );
}
