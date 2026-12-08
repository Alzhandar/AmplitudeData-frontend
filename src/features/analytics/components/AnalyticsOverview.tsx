"use client";

import { ReactNode, useMemo, useState } from "react";

import { Skeleton } from "@/features/common/components/ui/Skeleton";
import {
  formatAxisLabel,
  formatDelta,
  formatMoney,
  formatNumber,
  formatPercent,
  formatShortDateTime,
} from "../app-metrics-format";
import { useAppMetricsRegistrations, useAppMetricsTickets } from "../hooks";
import { buildPoints, pickRegistrationCell, pickTicketCell } from "../metrics-data";
import { DateRange, REPORT_START_DATE, previousRange } from "../period";
import { AnalyticsCountry, AppMetricsGroupBy, AppMetricsQuery } from "../types";
import { ErrorBanner } from "./error-banner";
import { MetricInfoPopover } from "./MetricInfoPopover";
import { ScopeBadge } from "./ScopeBadge";

type OverviewMetric = "valid" | "tickets" | "money";

const METRICS: { value: OverviewMetric; label: string }[] = [
  { value: "valid", label: "Регистрации" },
  { value: "tickets", label: "Билеты" },
  { value: "money", label: "Сумма заказов" },
];

function KpiCard({ label, value, hint, delta, loading, info }: { label: string; value: ReactNode; hint: string; delta: string | null; loading: boolean; info: ReactNode }) {
  const positive = delta?.startsWith("+");
  const negative = delta?.startsWith("-");
  return (
    <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-600">{label}</p>
        <MetricInfoPopover label={label}>{info}</MetricInfoPopover>
      </div>
      {loading ? (
        <>
          <Skeleton className="mt-3 h-9 w-28" />
          <Skeleton className="mt-2 h-4 w-36" />
        </>
      ) : (
        <>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{value}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            {delta ? (
              <span className={`rounded-full px-2 py-0.5 font-semibold ${positive ? "bg-emerald-50 text-emerald-700" : negative ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}>
                {delta}
              </span>
            ) : null}
            <span className="text-slate-500">{hint}</span>
          </div>
        </>
      )}
    </article>
  );
}

function Insight({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-2 text-sm leading-6 text-slate-700">
      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-indigo-500" aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

function TrendChart({ values, labels, color, label }: { values: number[]; labels: string[]; color: string; label: string }) {
  if (values.length === 0) return <p className="px-5 py-16 text-center text-sm text-slate-500">За выбранный период данных нет.</p>;
  const width = 800;
  const height = 260;
  const left = 46;
  const right = 16;
  const top = 20;
  const bottom = 42;
  const max = Math.max(...values, 1);
  const x = (index: number) => left + (index / Math.max(1, values.length - 1)) * (width - left - right);
  const y = (value: number) => top + (1 - value / max) * (height - top - bottom);
  const path = values.map((value, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(" ");
  const area = `${path} L${x(values.length - 1).toFixed(1)},${height - bottom} L${x(0).toFixed(1)},${height - bottom} Z`;
  const tickIndexes = [...new Set([0, Math.floor((values.length - 1) / 2), values.length - 1])];

  return (
    <div className="overflow-hidden px-2 pb-2 sm:px-5">
      <svg role="img" aria-label={`${label}: динамика за выбранный период`} viewBox={`0 0 ${width} ${height}`} className="h-auto min-h-[220px] w-full">
        <defs>
          <linearGradient id="overview-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.22" />
            <stop offset="1" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((ratio) => {
          const gridY = top + ratio * (height - top - bottom);
          const gridValue = Math.round(max * (1 - ratio));
          return (
            <g key={ratio}>
              <line x1={left} x2={width - right} y1={gridY} y2={gridY} stroke="#e2e8f0" />
              <text x={left - 8} y={gridY + 4} textAnchor="end" fontSize="12" fill="#64748b">{formatNumber(gridValue)}</text>
            </g>
          );
        })}
        <path d={area} fill="url(#overview-area)" />
        <path d={path} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {values.map((value, index) => (
          <circle key={index} cx={x(index)} cy={y(value)} r="3" fill="#fff" stroke={color} strokeWidth="2">
            <title>{`${labels[index]}: ${formatNumber(value)}`}</title>
          </circle>
        ))}
        {tickIndexes.map((index) => (
          <text key={index} x={x(index)} y={height - 14} textAnchor={index === 0 ? "start" : index === values.length - 1 ? "end" : "middle"} fontSize="12" fill="#64748b">
            {labels[index]}
          </text>
        ))}
      </svg>
    </div>
  );
}

export function AnalyticsOverview({ country, range, groupBy }: { country: AnalyticsCountry; range: DateRange; groupBy: AppMetricsGroupBy }) {
  const [metric, setMetric] = useState<OverviewMetric>("valid");
  const query: AppMetricsQuery = { groupBy, startDate: range.start, endDate: range.end };
  const previous = useMemo(() => previousRange(range), [range]);
  const canCompare = previous.start >= REPORT_START_DATE;
  const previousQuery: AppMetricsQuery = { groupBy, startDate: previous.start, endDate: previous.end };
  const registrations = useAppMetricsRegistrations(query);
  const tickets = useAppMetricsTickets(query);
  const previousRegistrations = useAppMetricsRegistrations(previousQuery, canCompare);
  const previousTickets = useAppMetricsTickets(previousQuery, canCompare);

  const reg = registrations.data ? pickRegistrationCell(registrations.data.totals, country) : null;
  const tix = tickets.data ? pickTicketCell(tickets.data.totals, country) : null;
  const previousReg = previousRegistrations.data ? pickRegistrationCell(previousRegistrations.data.totals, country) : null;
  const previousTix = previousTickets.data ? pickTicketCell(previousTickets.data.totals, country) : null;
  const points = useMemo(() => buildPoints(registrations.data, tickets.data, country), [registrations.data, tickets.data, country]);
  const effectiveMetric = country === "all" && metric === "money" ? "tickets" : metric;
  const values = points.map((point) => point.values[effectiveMetric]);
  const labels = points.map((point) => formatAxisLabel(point.start, groupBy));
  const loading = registrations.loading || tickets.loading;
  const firstLoad = (registrations.loading && registrations.data === null) || (tickets.loading && tickets.data === null);
  const currency = country === "all" ? "" : tickets.data?.currencies[country] ?? "";

  const delta = (current?: number, before?: number) => current === undefined || before === undefined || !canCompare ? null : formatDelta(current, before);
  const regDelta = delta(reg?.valid, previousReg?.valid);
  const ticketsDelta = delta(tix?.tickets, previousTix?.tickets);
  const buyersDelta = delta(tix?.buyers, previousTix?.buyers);
  const moneyDelta = country === "all" ? null : delta(tix?.money, previousTix?.money);
  const insights = [
    regDelta ? <>Целевые регистрации изменились на <strong>{regDelta}</strong> к предыдущему равному периоду.</> : null,
    ticketsDelta ? <>Количество билетов изменилось на <strong>{ticketsDelta}</strong>.</> : null,
    buyersDelta ? <>Количество покупателей изменилось на <strong>{buyersDelta}</strong>.</> : null,
  ].filter(Boolean) as ReactNode[];

  const moneyValue = tickets.data && tix
    ? country === "all"
      ? <span className="block text-xl leading-7"><span className="block">{formatMoney(tickets.data.totals.kz.money, tickets.data.currencies.kz || "KZT")}</span><span className="block">{formatMoney(tickets.data.totals.uz.money, tickets.data.currencies.uz || "UZS")}</span></span>
      : formatMoney(tix.money, currency)
    : "—";

  function reload() {
    registrations.reload();
    tickets.reload();
    if (canCompare) {
      previousRegistrations.reload();
      previousTickets.reload();
    }
  }

  return (
    <section id="analytics-panel-overview" role="tabpanel" aria-labelledby="analytics-tab-overview" className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-slate-950">Главное за период</h2>
            <ScopeBadge country={country} />
          </div>
          <p className="mt-1 text-sm leading-6 text-slate-600">Ключевые показатели и сравнение с предыдущим периодом такой же длины.</p>
        </div>
        <button type="button" onClick={reload} disabled={loading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
          <svg aria-hidden="true" className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20 11a8 8 0 10-2.34 5.66" strokeLinecap="round"/><path d="M20 5v6h-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
          Обновить обзор
        </button>
      </div>

      {registrations.error || tickets.error ? <div className="space-y-2">{registrations.error ? <ErrorBanner message={`Регистрации: ${registrations.error}`} /> : null}{tickets.error ? <ErrorBanner message={`Продажи: ${tickets.error}`} /> : null}</div> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard loading={firstLoad} label="Целевые регистрации" value={reg ? formatNumber(reg.valid) : "—"} delta={regDelta} hint={reg ? `${formatNumber(reg.excluded)} исключено` : "за выбранный период"} info="Все регистрации, кроме аккаунтов с устройств сотрудников: iPhone, на котором за неделю создано пять и более аккаунтов." />
        <KpiCard loading={firstLoad} label="Повторно активировались" value={reg ? formatNumber(reg.returned) : "—"} delta={delta(reg?.returned, previousReg?.returned)} hint={reg ? `${formatPercent(reg.returned, reg.valid)} от целевых` : "за выбранный период"} info="Целевая регистрация, после которой было любое событие приложения в более поздний день. Это накопительный показатель, а не D1/D7 retention." />
        <KpiCard loading={firstLoad} label="Билеты" value={tix ? formatNumber(tix.tickets) : "—"} delta={ticketsDelta} hint="без вычета возвратов" info="Билеты, купленные через мобильное приложение. Возвраты пока не вычитаются." />
        <KpiCard loading={firstLoad} label="Покупатели" value={tix ? formatNumber(tix.buyers) : "—"} delta={buyersDelta} hint="уникальные за период" info="Каждый гость считается один раз за весь выбранный период." />
        <KpiCard loading={firstLoad} label="Сумма заказов" value={moneyValue} delta={moneyDelta} hint="заказы с билетами" info="Полная сумма заказов, в которых есть билеты. Возвраты не вычитаются, поэтому это не чистая выручка." />
      </div>

      {insights.length > 0 ? (
        <aside className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 sm:p-5" aria-labelledby="overview-insights-title">
          <h3 id="overview-insights-title" className="text-sm font-semibold text-indigo-950">Что изменилось</h3>
          <ul className="mt-2 grid gap-1 lg:grid-cols-3">{insights.map((item, index) => <Insight key={index}>{item}</Insight>)}</ul>
        </aside>
      ) : null}

      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-busy={loading}>
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h3 className="text-base font-semibold text-slate-950">Динамика</h3>
            <p className="mt-0.5 text-sm text-slate-500">
              {registrations.data?.registrations_synced_at ? `Регистрации обновлены ${formatShortDateTime(registrations.data.registrations_synced_at)}` : "Выбранный период"}
              {tickets.data?.generated_at ? ` · продажи рассчитаны ${formatShortDateTime(tickets.data.generated_at)}` : ""}
            </p>
          </div>
          <div role="tablist" aria-label="Показатель графика" className="flex min-h-11 max-w-full overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-1">
            {METRICS.map((item) => {
              const disabled = item.value === "money" && country === "all";
              const selected = effectiveMetric === item.value;
              return <button key={item.value} type="button" role="tab" aria-selected={selected} disabled={disabled} onClick={() => setMetric(item.value)} className={`min-h-11 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-40 ${selected ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:text-slate-900"}`}>{item.label}</button>;
            })}
          </div>
        </div>
        {firstLoad ? <div className="p-5"><Skeleton className="h-64 w-full" /></div> : <TrendChart values={values} labels={labels} color={effectiveMetric === "valid" ? "#4f46e5" : effectiveMetric === "tickets" ? "#ea580c" : "#15803d"} label={METRICS.find((item) => item.value === effectiveMetric)?.label ?? "Показатель"} />}
      </article>
    </section>
  );
}
