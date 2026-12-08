"use client";

import { KeyboardEvent, ReactNode, useRef, useState } from "react";

import { Skeleton } from "@/features/common/components/ui/Skeleton";
import {
  currencyLabel,
  downloadCsv,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPeriod,
  formatPeriodPlain,
  formatShortDate,
  formatShortDateTime,
} from "../app-metrics-format";
import { pickRegistrationCell, pickTicketCell } from "../metrics-data";
import {
  AnalyticsCountry,
  AppMetricsGroupBy,
  AppMetricsRegistrations,
  AppMetricsTicketCell,
  AppMetricsTickets,
} from "../types";

const TH = "sticky top-0 z-10 bg-white px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-5";
const TD = "px-1.5 py-3 text-right tabular-nums text-slate-700 sm:px-5";
const TOTAL_TD = "sticky bottom-0 border-t border-slate-200 bg-slate-50 py-3";

const COUNTRY_NAMES: Record<AnalyticsCountry, string> = { kz: "Казахстан", uz: "Узбекистан", all: "Обе страны" };

type TabKey = "registrations" | "tickets";

const TABS: { key: TabKey; label: string }[] = [
  { key: "registrations", label: "Регистрации" },
  { key: "tickets", label: "Билеты" },
];

type Resource<T> = { data: T | null; loading: boolean; stale: boolean; failed: boolean };

function PeriodCell({ start, end, groupBy, inProgress, partial }: { start: string; end: string; groupBy: AppMetricsGroupBy; inProgress: boolean; partial: boolean }) {
  const { main, year } = formatPeriod(start, end, groupBy);
  return (
    <th scope="row" className="sticky left-0 whitespace-nowrap bg-white px-4 py-3 text-left font-normal group-hover:bg-slate-50 sm:px-5">
      <span className="text-sm font-medium text-slate-800">{main}</span>
      <span className="block sm:inline">
        <span className="text-xs text-slate-400 sm:ml-2">{year}</span>
        {inProgress ? (
          <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">идёт</span>
        ) : null}
        {partial ? (
          <span
            title="Период выходит за выбранные даты: посчитана только часть его дней"
            className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200"
          >
            часть
          </span>
        ) : null}
      </span>
    </th>
  );
}

function Notes({ children }: { children: ReactNode }) {
  return (
    <details className="group border-t border-slate-100 px-5 py-3 sm:px-6">
      <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-700">Как считается</summary>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">{children}</p>
    </details>
  );
}

function PeriodsScroll({ label, minWidth, children }: { label: string; minWidth: string; children: ReactNode }) {
  return (
    <div className="max-h-[22rem] overflow-auto" tabIndex={0} aria-label={label}>
      <table className={`w-full text-sm ${minWidth}`}>{children}</table>
    </div>
  );
}

function RegistrationsPanel({ data, country, rowLimit }: { data: AppMetricsRegistrations; country: AnalyticsCountry; rowLimit?: number }) {
  const noActivity = data.activity_through === null;
  const rows = [...data.rows].reverse().slice(0, rowLimit);
  const totals = pickRegistrationCell(data.totals, country);
  const groupBy = data.group_by;

  return (
    <>
      <PeriodsScroll label="Регистрации по периодам" minWidth="min-w-[640px]">
        <caption className="sr-only">Регистрации по периодам за выбранные даты</caption>
        <thead>
          <tr className="border-b border-slate-100">
            <th scope="col" className={`${TH} left-0 z-20 !text-left`}>Период</th>
            <th scope="col" className={TH}>Всего</th>
            <th scope="col" className={TH} title="Регистрации с устройств сотрудников">Исключено</th>
            <th scope="col" className={TH}>Целевые</th>
            <th scope="col" className={TH}>Повторно активировались</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => {
            const cell = pickRegistrationCell(row, country);
            return (
              <tr key={row.period_start} className="group hover:bg-slate-50">
                <PeriodCell start={row.period_start} end={row.period_end} groupBy={groupBy} inProgress={row.in_progress} partial={row.partial} />
                <td className={TD}>{formatNumber(cell.registrations)}</td>
                <td className={TD}>
                  {formatNumber(cell.excluded)}
                  {cell.excluded_devices > 0 ? <span className="block text-xs text-slate-400">{cell.excluded_devices} устр.</span> : null}
                </td>
                <td className={`${TD} font-semibold text-slate-900`}>{formatNumber(cell.valid)}</td>
                <td className={TD}>
                  {noActivity ? (
                    "—"
                  ) : (
                    <>
                      {formatNumber(cell.returned)}
                      <span className="block text-xs text-slate-400">{formatPercent(cell.returned, cell.valid)}</span>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="font-semibold text-slate-900">
            <td className={`${TOTAL_TD} left-0 z-10 px-4 text-left sm:px-5`}>Итого за период</td>
            <td className={`${TOTAL_TD} ${TD}`}>{formatNumber(totals.registrations)}</td>
            <td className={`${TOTAL_TD} ${TD}`}>{formatNumber(totals.excluded)}</td>
            <td className={`${TOTAL_TD} ${TD}`}>{formatNumber(totals.valid)}</td>
            <td className={`${TOTAL_TD} ${TD}`}>
              {noActivity ? (
                "—"
              ) : (
                <>
                  {formatNumber(totals.returned)}
                  <span className="block text-xs font-normal text-slate-400">{formatPercent(totals.returned, totals.valid)}</span>
                </>
              )}
            </td>
          </tr>
        </tfoot>
      </PeriodsScroll>
      <Notes>
        «Исключено» — регистрации с устройств сотрудников: iPhone, на котором за неделю создано 5 и более аккаунтов. «Целевые» — все остальные. «Повторно активировались» — целевые
        регистрации, после которых было любое событие в приложении в день позже регистрации; это накопительный показатель, а не D1/D7: у старых периодов окно наблюдения
        длиннее. Неделя — с понедельника по воскресенье.
        {noActivity ? " События Amplitude ещё не загружены, поэтому «Повторно активировались» пока пусто." : ""}
      </Notes>
    </>
  );
}

function MoneyCell({ cells, currencies, country }: { cells: { kz: AppMetricsTicketCell; uz: AppMetricsTicketCell }; currencies: { kz: string; uz: string }; country: AnalyticsCountry }) {
  if (country !== "all") return <>{formatMoney(cells[country].money, currencies[country])}</>;
  return (
    <>
      <span className="block">{formatMoney(cells.kz.money, currencies.kz || "KZT")}</span>
      <span className="block text-slate-500">{formatMoney(cells.uz.money, currencies.uz || "UZS")}</span>
    </>
  );
}

function TicketsPanel({ data, country, rowLimit }: { data: AppMetricsTickets; country: AnalyticsCountry; rowLimit?: number }) {
  const rows = [...data.rows].reverse().slice(0, rowLimit);
  const totals = pickTicketCell(data.totals, country);
  const groupBy = data.group_by;
  const currencies = data.currencies;

  return (
    <>
      <PeriodsScroll label="Билеты по периодам" minWidth="min-w-[600px]">
        <caption className="sr-only">Продажи билетов по периодам за выбранные даты</caption>
        <thead>
          <tr className="border-b border-slate-100">
            <th scope="col" className={`${TH} left-0 z-20 !text-left`}>Период</th>
            <th scope="col" className={TH}>Покупатели</th>
            <th scope="col" className={TH}>Билеты</th>
            <th scope="col" className={TH}>Сумма</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => {
            const cell = pickTicketCell(row, country);
            return (
              <tr key={row.period_start} className="group hover:bg-slate-50">
                <PeriodCell start={row.period_start} end={row.period_end} groupBy={groupBy} inProgress={row.in_progress} partial={row.partial} />
                <td className={TD}>{formatNumber(cell.buyers)}</td>
                <td className={`${TD} font-semibold text-slate-900`}>{formatNumber(cell.tickets)}</td>
                <td className={TD}><MoneyCell cells={row} currencies={currencies} country={country} /></td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="font-semibold text-slate-900">
            <td className={`${TOTAL_TD} left-0 z-10 px-4 text-left sm:px-5`}>Итого за период</td>
            <td className={`${TOTAL_TD} ${TD}`}>{formatNumber(totals.buyers)}</td>
            <td className={`${TOTAL_TD} ${TD}`}>{formatNumber(totals.tickets)}</td>
            <td className={`${TOTAL_TD} ${TD}`}><MoneyCell cells={data.totals} currencies={currencies} country={country} /></td>
          </tr>
        </tfoot>
      </PeriodsScroll>
      <Notes>
        Билеты, купленные через мобильное приложение. Покупатель — уникальный гость: в строке «Итого» он посчитан один раз за весь период, поэтому покупатели по строкам не
        складываются. Билеты и сумма даны без вычета возвратов; сумма — стоимость заказов, в которых есть билеты. Время местное.
      </Notes>
    </>
  );
}

function registrationsCsv(data: AppMetricsRegistrations, country: AnalyticsCountry) {
  const noActivity = data.activity_through === null;
  const totals = pickRegistrationCell(data.totals, country);
  const lines = data.rows.map((row) => {
    const cell = pickRegistrationCell(row, country);
    return [
      formatPeriodPlain(row.period_start, row.period_end, data.group_by),
      cell.registrations,
      cell.excluded,
      cell.valid,
      noActivity ? "" : cell.returned,
      noActivity || cell.valid === 0 ? "" : ((cell.returned / cell.valid) * 100).toFixed(1).replace(".", ","),
    ];
  });
  downloadCsv(`registrations-${country}-${data.group_by}-${data.start_date}-${data.end_date}.csv`, [
    ["Период", "Всего", "Исключено (устройства сотрудников)", "Целевые", "Повторно активировались", "Доля повторно активировавшихся от целевых, %"],
    ...lines,
    ["Итого", totals.registrations, totals.excluded, totals.valid, noActivity ? "" : totals.returned, ""],
  ]);
}

function ticketsCsv(data: AppMetricsTickets, country: AnalyticsCountry) {
  const totals = pickTicketCell(data.totals, country);
  const currencies = data.currencies;
  const money = (cells: { kz: AppMetricsTicketCell; uz: AppMetricsTicketCell }) =>
    country === "all" ? [Math.round(cells.kz.money), Math.round(cells.uz.money)] : [Math.round(cells[country].money)];
  const moneyHeaders =
    country === "all"
      ? [`Сумма заказов с билетами, ${currencyLabel(currencies.kz || "KZT")}`, `Сумма заказов с билетами, ${currencyLabel(currencies.uz || "UZS")}`]
      : [`Сумма заказов с билетами, ${currencyLabel(currencies[country])}`];
  const lines = data.rows.map((row) => {
    const cell = pickTicketCell(row, country);
    return [formatPeriodPlain(row.period_start, row.period_end, data.group_by), cell.buyers, cell.tickets, ...money(row)];
  });
  downloadCsv(`tickets-${country}-${data.group_by}-${data.start_date}-${data.end_date}.csv`, [
    ["Период", "Покупатели", "Билеты", ...moneyHeaders],
    ...lines,
    ["Итого за период", totals.buyers, totals.tickets, ...money(data.totals)],
  ]);
}

export function PeriodsTables({
  registrations,
  tickets,
  country,
}: {
  registrations: Resource<AppMetricsRegistrations>;
  tickets: Resource<AppMetricsTickets>;
  country: AnalyticsCountry;
}) {
  const [tab, setTab] = useState<TabKey>("registrations");
  const [expanded, setExpanded] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const tabRefs = useRef<Record<TabKey, HTMLButtonElement | null>>({ registrations: null, tickets: null });

  const active = tab === "registrations" ? registrations : tickets;
  const rowsCount = active.data ? active.data.rows.length : 0;
  const stale = active.stale;

  const freshness =
    tab === "registrations" && registrations.data
      ? [
          registrations.data.registrations_synced_at ? `Регистрации загружены ${formatShortDateTime(registrations.data.registrations_synced_at)}` : "",
          registrations.data.activity_through ? `события Amplitude по ${formatShortDate(registrations.data.activity_through)}` : "",
        ]
          .filter(Boolean)
          .join(" · ")
      : tab === "tickets" && tickets.data
        ? `Данные на ${formatShortDateTime(tickets.data.generated_at)}`
        : "";

  function exportCsv() {
    if (tab === "registrations" && registrations.data) registrationsCsv(registrations.data, country);
    if (tab === "tickets" && tickets.data) ticketsCsv(tickets.data, country);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const next: TabKey = tab === "registrations" ? "tickets" : "registrations";
    setTab(next);
    tabRefs.current[next]?.focus();
    event.preventDefault();
  }

  return (
    <section aria-label="Данные по периодам" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-busy={active.loading || stale}>
      <div className={`flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 ${expanded ? "border-b border-slate-100" : ""}`}>
        <div>
          <h3 className="text-base font-semibold text-slate-950">По периодам</h3>
          <p className="mt-0.5 text-sm text-slate-500">
            {COUNTRY_NAMES[country]}
            {freshness ? ` · ${freshness}` : ""}
          </p>
        </div>
        {expanded ? <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Что показывать по периодам" onKeyDown={onKeyDown} className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {TABS.map((item) => {
              const selected = item.key === tab;
              return (
                <button
                  key={item.key}
                  ref={(node) => {
                    tabRefs.current[item.key] = node;
                  }}
                  id={`periods-tab-${item.key}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="periods-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => {
                    setTab(item.key);
                    setShowAll(false);
                  }}
                  className={[
                    "min-h-11 rounded-lg px-3.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
                    selected ? "bg-white text-slate-950 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:text-slate-900",
                  ].join(" ")}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={active.data === null || rowsCount === 0 || stale}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 19h14" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            CSV
          </button>
        </div> : (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-expanded="false"
          >
            Показать данные
          </button>
        )}
      </div>

      {expanded ? <div id="periods-panel" role="tabpanel" aria-labelledby={`periods-tab-${tab}`}>
        {active.loading && active.data === null ? (
          <div className="space-y-3 px-5 py-4" aria-hidden="true">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-6 w-full" />
            ))}
          </div>
        ) : active.failed && active.data === null ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">Не удалось загрузить данные. Нажмите «Обновить» над графиком.</p>
        ) : active.data === null || rowsCount === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">За выбранный период данных нет.</p>
        ) : (
          <div className={stale ? "opacity-60 transition-opacity" : "transition-opacity"}>
            {tab === "registrations" && registrations.data ? <RegistrationsPanel data={registrations.data} country={country} rowLimit={showAll ? undefined : 5} /> : null}
            {tab === "tickets" && tickets.data ? <TicketsPanel data={tickets.data} country={country} rowLimit={showAll ? undefined : 5} /> : null}
          </div>
        )}
        {active.data && rowsCount > 5 ? (
          <div className="flex justify-center border-t border-slate-100 px-5 py-3">
            <button
              type="button"
              onClick={() => setShowAll((value) => !value)}
              className="min-h-11 rounded-xl px-4 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-expanded={showAll}
            >
              {showAll ? "Показать последние 5" : `Показать все (${formatNumber(rowsCount)})`}
            </button>
          </div>
        ) : null}
      </div> : null}
    </section>
  );
}
