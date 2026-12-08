"use client";

import { ReactNode, useMemo, useState } from "react";

import { Skeleton } from "@/features/common/components/ui/Skeleton";
import {
  formatDelta,
  formatFullDate,
  formatMoney,
  formatNumber,
  formatPercent,
} from "../app-metrics-format";
import { MetricKey, alignPrevious, buildPoints, pickRegistrationCell, pickTicketCell } from "../metrics-data";
import { DateRange, REPORT_START_DATE, previousRange } from "../period";
import { useAppMetricsRegistrations, useAppMetricsTickets } from "../hooks";
import { AnalyticsCountry, AppMetricsGroupBy, AppMetricsQuery } from "../types";
import { ErrorBanner } from "./error-banner";
import { Segmented } from "./Segmented";
import { MetricsChart } from "./MetricsChart";
import { MetricInfoPopover } from "./MetricInfoPopover";
import { PeriodsTables } from "./MetricsTables";

type MetricsSectionProps = {
  country: AnalyticsCountry;
  range: DateRange;
  groupBy: AppMetricsGroupBy;
  onGroupByChange: (groupBy: AppMetricsGroupBy) => void;
  onApplyRange: (range: DateRange) => void;
};

const GROUPS: { value: AppMetricsGroupBy; label: string }[] = [
  { value: "day", label: "Дни" },
  { value: "week", label: "Недели" },
  { value: "month", label: "Месяцы" },
];

const COUNTRY_TITLES: Record<AnalyticsCountry, string> = { kz: "Казахстан", uz: "Узбекистан", all: "Обе страны" };
const GROUP_TITLES: Record<AppMetricsGroupBy, string> = { day: "по дням", week: "по неделям", month: "по месяцам" };

function KpiTile({
  label,
  value,
  hint,
  delta,
  loading,
  title,
  className = "",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  delta?: string | null;
  loading: boolean;
  title?: string;
  className?: string;
}) {
  return (
    <div className={`min-w-0 bg-white px-4 py-4 sm:px-5 sm:py-5 ${className}`}>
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
          {delta ? (
            <p className="mt-1 text-sm font-medium text-slate-700">
              {delta} <span className="font-normal text-slate-500">к прошлому периоду</span>
            </p>
          ) : null}
          {hint ? <p className="mt-1 text-sm leading-5 text-slate-500">{hint}</p> : null}
        </>
      )}
    </div>
  );
}

export function MetricsSection({ country, range, groupBy, onGroupByChange, onApplyRange }: MetricsSectionProps) {
  const [compare, setCompare] = useState(false);

  const query: AppMetricsQuery = { groupBy, startDate: range.start, endDate: range.end };
  const previous = useMemo(() => previousRange(range), [range]);
  const compareDisabledReason =
    previous.start < REPORT_START_DATE
      ? `Нет данных за прошлый период: показатели собираются с ${formatFullDate(REPORT_START_DATE)}`
      : null;
  const compareOn = compare && compareDisabledReason === null;
  const previousQuery: AppMetricsQuery = { groupBy, startDate: previous.start, endDate: previous.end };

  const registrations = useAppMetricsRegistrations(query);
  const tickets = useAppMetricsTickets(query);
  const previousRegistrations = useAppMetricsRegistrations(previousQuery, compareOn);
  const previousTickets = useAppMetricsTickets(previousQuery, compareOn);

  const registrationsData = registrations.data;
  const ticketsData = tickets.data;
  const stale = registrations.stale || tickets.stale;
  const firstLoad = (registrations.loading && registrationsData === null) || (tickets.loading && ticketsData === null);
  const anyLoading = registrations.loading || tickets.loading;

  const points = useMemo(() => buildPoints(registrationsData, ticketsData, country), [registrationsData, ticketsData, country]);
  const previousPoints = useMemo(() => {
    if (!compareOn) return null;
    return alignPrevious(points, buildPoints(previousRegistrations.data, previousTickets.data, country));
  }, [compareOn, points, previousRegistrations.data, previousTickets.data, country]);

  const regTotals = registrationsData ? pickRegistrationCell(registrationsData.totals, country) : null;
  const tixTotals = ticketsData ? pickTicketCell(ticketsData.totals, country) : null;
  const previousRegTotals = compareOn && previousRegistrations.data ? pickRegistrationCell(previousRegistrations.data.totals, country) : null;
  const previousTixTotals = compareOn && previousTickets.data ? pickTicketCell(previousTickets.data.totals, country) : null;

  const noActivity = registrationsData !== null && registrationsData.activity_through === null;
  const notSynced = registrationsData !== null && registrationsData.registrations_synced_at === null;
  const currency = country === "all" ? "" : (ticketsData?.currencies[country] ?? "");

  const unavailable: Partial<Record<MetricKey, string>> = {};
  if (registrations.error) {
    (["valid", "returned", "excluded", "total"] as MetricKey[]).forEach((key) => (unavailable[key] = "Регистрации не загрузились"));
  } else if (noActivity) {
    unavailable.returned = "События Amplitude ещё не загружены";
  }
  if (tickets.error) {
    (["tickets", "buyers", "money"] as MetricKey[]).forEach((key) => (unavailable[key] = "Билеты не загрузились"));
  } else if (country === "all") {
    unavailable.money = "Тенге и сумы нельзя складывать: выберите страну";
  }

  const moneyValue: ReactNode =
    ticketsData && tixTotals
      ? country === "all"
        ? (
            <span className="block whitespace-nowrap text-xl leading-7">
              <span className="block">{formatMoney(ticketsData.totals.kz.money, ticketsData.currencies.kz || "KZT")}</span>
              <span className="block">{formatMoney(ticketsData.totals.uz.money, ticketsData.currencies.uz || "UZS")}</span>
            </span>
          )
        : formatMoney(tixTotals.money, currency)
      : "—";

  const delta = (current: number | undefined, before: number | undefined) =>
    current === undefined || before === undefined ? null : formatDelta(current, before);

  const rangeText = `${formatFullDate(range.start)} – ${formatFullDate(range.end)}`;
  const summary = `Регистрации, билеты и сумма заказов ${GROUP_TITLES[groupBy]}, ${COUNTRY_TITLES[country]}, ${rangeText}`;
  const fileStem = `metrics-${country}-${groupBy}-${range.start}-${range.end}`;
  const hasData = points.length > 0;

  function reload() {
    registrations.reload();
    tickets.reload();
    if (compareOn) {
      previousRegistrations.reload();
      previousTickets.reload();
    }
  }

  return (
    <div className="space-y-5">
      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-busy={anyLoading}>
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h3 className="text-base font-semibold text-slate-950">Динамика {GROUP_TITLES[groupBy]}</h3>
            <p className="mt-0.5 text-sm text-slate-500">
              {COUNTRY_TITLES[country]} · {rangeText}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented options={GROUPS} value={groupBy} onChange={onGroupByChange} label="Шаг графика" hideLabel />
            <button
              type="button"
              onClick={reload}
              disabled={anyLoading}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <svg aria-hidden="true" className={`h-4 w-4 ${anyLoading ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M20 11a8 8 0 10-2.34 5.66" strokeLinecap="round" />
                <path d="M20 5v6h-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Обновить
            </button>
          </div>
        </div>

        {registrations.error || tickets.error ? (
          <div className="space-y-2 border-b border-slate-100 px-5 py-3">
            {registrations.error ? <ErrorBanner message={`Регистрации: ${registrations.error}`} /> : null}
            {tickets.error ? <ErrorBanner message={`Билеты: ${tickets.error}`} /> : null}
          </div>
        ) : null}

        {notSynced ? (
          <p className="border-b border-amber-100 bg-amber-50 px-5 py-3 text-sm font-medium text-amber-900" role="status">
            Регистрации ещё не загружены из приложения. Данные появятся после первой синхронизации (она запускается автоматически каждые 30 минут).
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-px border-b border-slate-100 bg-slate-100 sm:grid-cols-3 xl:grid-cols-5">
          <KpiTile
            loading={firstLoad}
            label="Целевые регистрации"
            value={regTotals ? formatNumber(regTotals.valid) : "—"}
            delta={delta(regTotals?.valid, previousRegTotals?.valid)}
            hint={regTotals ? `из ${formatNumber(regTotals.registrations)} всего · исключено ${formatNumber(regTotals.excluded)}` : undefined}
            title="Все регистрации минус устройства сотрудников"
          />
          <KpiTile
            loading={firstLoad}
            label="Повторно активировались"
            value={regTotals && !noActivity ? formatNumber(regTotals.returned) : "—"}
            hint={regTotals && !noActivity ? `${formatPercent(regTotals.returned, regTotals.valid)} от целевых` : undefined}
            title="Целевые регистрации, после которых было событие в приложении в любой день позже дня регистрации"
          />
          <KpiTile
            loading={firstLoad}
            label="Билеты"
            value={tixTotals ? formatNumber(tixTotals.tickets) : "—"}
            delta={delta(tixTotals?.tickets, previousTixTotals?.tickets)}
            hint="без вычета возвратов"
          />
          <KpiTile
            loading={firstLoad}
            label="Покупатели"
            value={tixTotals ? formatNumber(tixTotals.buyers) : "—"}
            delta={delta(tixTotals?.buyers, previousTixTotals?.buyers)}
            hint={country === "all" ? "сумма по странам" : "каждый гость один раз за период"}
            title="Уникальные покупатели за весь выбранный период"
          />
          <KpiTile
            loading={firstLoad}
            className="col-span-2 sm:col-span-2 xl:col-span-1"
            label="Сумма заказов с билетами"
            value={moneyValue}
            delta={country === "all" ? null : delta(tixTotals?.money, previousTixTotals?.money)}
          />
        </div>

        {firstLoad ? (
          <div className="px-5 py-6" aria-hidden="true">
            <Skeleton className="h-[420px] w-full" />
          </div>
        ) : hasData ? (
          <MetricsChart
            points={points}
            previous={previousPoints}
            groupBy={groupBy}
            currency={currency}
            unavailable={unavailable}
            compare={compareOn}
            compareDisabledReason={compareDisabledReason}
            compareLoading={previousRegistrations.loading || previousTickets.loading}
            onCompareChange={setCompare}
            stale={stale}
            summary={summary}
            fileStem={fileStem}
            onApplyRange={(start, end) => onApplyRange({ start: start < range.start ? range.start : start, end: end > range.end ? range.end : end })}
          />
        ) : registrations.error && tickets.error ? null : (
          <p className="px-5 py-12 text-center text-sm text-slate-500">За выбранный период данных нет.</p>
        )}
      </article>

      <PeriodsTables
        country={country}
        registrations={{ data: registrationsData, loading: registrations.loading, stale: registrations.stale, failed: registrations.error !== null }}
        tickets={{ data: ticketsData, loading: tickets.loading, stale: tickets.stale, failed: tickets.error !== null }}
      />
    </div>
  );
}
