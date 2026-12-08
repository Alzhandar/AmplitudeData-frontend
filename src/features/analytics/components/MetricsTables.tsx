"use client";

import { ReactNode, useState } from "react";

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

const VISIBLE_ROWS = 14;
const TH = "px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-5";
const TD = "px-1.5 py-3 text-right tabular-nums text-slate-700 sm:px-5";

const COUNTRY_NAMES: Record<AnalyticsCountry, string> = { kz: "Казахстан", uz: "Узбекистан", all: "обе страны" };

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

function TableShell({
  title,
  description,
  freshness,
  loading,
  stale,
  empty,
  failed,
  canExport,
  onExport,
  note,
  footer,
  children,
}: {
  title: string;
  description: string;
  freshness: string;
  loading: boolean;
  stale: boolean;
  empty: boolean;
  failed: boolean;
  canExport: boolean;
  onExport: () => void;
  note: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-busy={loading || stale}>
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h3 className="text-base font-semibold text-slate-950">{title}</h3>
          <p className="mt-0.5 text-sm text-slate-500">{description}</p>
          {freshness ? <p className="mt-1 text-xs font-medium text-slate-500">{freshness}</p> : null}
        </div>
        <button
          type="button"
          onClick={onExport}
          disabled={!canExport}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 19h14" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          CSV
        </button>
      </div>

      {loading ? (
        <div className="space-y-3 px-5 py-4" aria-hidden="true">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-6 w-full" />
          ))}
        </div>
      ) : failed ? (
        <p className="px-5 py-10 text-center text-sm text-slate-500">Не удалось загрузить данные. Нажмите «Обновить» над графиком.</p>
      ) : empty ? (
        <p className="px-5 py-10 text-center text-sm text-slate-500">За выбранный период данных нет.</p>
      ) : (
        <div className={stale ? "opacity-60 transition-opacity" : "transition-opacity"}>
          {children}
          {footer}
          <p className="border-t border-slate-100 px-5 py-3 text-xs leading-relaxed text-slate-500">{note}</p>
        </div>
      )}
    </section>
  );
}

function ShowAll({ total, expanded, onToggle }: { total: number; expanded: boolean; onToggle: () => void }) {
  if (total <= VISIBLE_ROWS) return null;
  return (
    <div className="border-t border-slate-100 px-5 py-3">
      <button type="button" onClick={onToggle} className="text-xs font-medium text-indigo-600 hover:text-indigo-800">
        {expanded ? `Показать только последние ${VISIBLE_ROWS}` : `Показать все периоды (${total})`}
      </button>
    </div>
  );
}

export function RegistrationsTable({
  data,
  country,
  loading,
  stale,
  failed,
}: {
  data: AppMetricsRegistrations | null;
  country: AnalyticsCountry;
  loading: boolean;
  stale: boolean;
  failed: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const noActivity = data !== null && data.activity_through === null;
  const rows = data ? [...data.rows].reverse() : [];
  const visible = expanded ? rows : rows.slice(0, VISIBLE_ROWS);
  const totals = data ? pickRegistrationCell(data.totals, country) : null;
  const groupBy = data?.group_by ?? "week";

  function exportCsv() {
    if (!data || !totals) return;
    const lines = [...data.rows].map((row) => {
      const cell = pickRegistrationCell(row, country);
      return [
        formatPeriodPlain(row.period_start, row.period_end, groupBy),
        cell.registrations,
        cell.excluded,
        cell.valid,
        noActivity ? "" : cell.returned,
        noActivity || cell.valid === 0 ? "" : ((cell.returned / cell.valid) * 100).toFixed(1).replace(".", ","),
      ];
    });
    downloadCsv(`registrations-${country}-${groupBy}-${data.start_date}-${data.end_date}.csv`, [
      ["Период", "Всего", "Исключено (устройства сотрудников)", "Верных", "Вернулись", "Доля вернувшихся от верных, %"],
      ...lines,
      ["Итого", totals.registrations, totals.excluded, totals.valid, noActivity ? "" : totals.returned, ""],
    ]);
  }

  const freshness = data
    ? [
        data.registrations_synced_at ? `Регистрации загружены ${formatShortDateTime(data.registrations_synced_at)}` : "",
        data.activity_through ? `события Amplitude по ${formatShortDate(data.activity_through)}` : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <TableShell
      title="Регистрации по периодам"
      description={`${COUNTRY_NAMES[country][0].toUpperCase()}${COUNTRY_NAMES[country].slice(1)}`}
      freshness={freshness}
      loading={loading && data === null}
      stale={stale}
      empty={data !== null && rows.length === 0}
      failed={failed && data === null}
      canExport={data !== null && rows.length > 0 && !stale}
      onExport={exportCsv}
      note={
        <>
          «Исключено» — регистрации с устройств сотрудников: iPhone, на котором за неделю создано 5 и более аккаунтов. «Верные» — все остальные.
          «Вернулись» — верные регистрации, после которых было любое событие в приложении в день позже регистрации; это накопительный показатель, а не
          D1/D7: у старых периодов окно наблюдения длиннее. Неделя — с понедельника по воскресенье.
          {noActivity ? " События Amplitude ещё не загружены, поэтому «Вернулись» пока пусто." : ""}
        </>
      }
      footer={<ShowAll total={rows.length} expanded={expanded} onToggle={() => setExpanded((value) => !value)} />}
    >
      <div className="overflow-x-auto" tabIndex={0} aria-label="Регистрации по периодам">
        <table className="w-full min-w-[640px] text-sm">
          <caption className="sr-only">Регистрации по периодам за выбранные даты</caption>
          <thead>
            <tr className="border-b border-slate-100">
              <th scope="col" className={`${TH} sticky left-0 bg-white !text-left`}>Период</th>
              <th scope="col" className={TH}>Всего</th>
              <th scope="col" className={TH} title="Регистрации с устройств сотрудников">Исключено</th>
              <th scope="col" className={TH}>Верных</th>
              <th scope="col" className={TH} title="Верные регистрации, после которых было событие в любой день позже дня регистрации">Вернулись</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map((row) => {
              const cell = pickRegistrationCell(row, country);
              return (
                <tr key={row.period_start} className="group hover:bg-slate-50">
                  <PeriodCell start={row.period_start} end={row.period_end} groupBy={groupBy} inProgress={row.in_progress} partial={row.partial} />
                  <td className={TD}>{formatNumber(cell.registrations)}</td>
                  <td className={TD}>
                    {formatNumber(cell.excluded)}
                    {cell.excluded_devices > 0 ? <span className="block text-[11px] text-slate-400">{cell.excluded_devices} устр.</span> : null}
                  </td>
                  <td className={`${TD} font-semibold text-slate-900`}>{formatNumber(cell.valid)}</td>
                  <td className={TD}>
                    {noActivity ? (
                      "—"
                    ) : (
                      <>
                        {formatNumber(cell.returned)}
                        <span className="block text-[11px] text-slate-400">{formatPercent(cell.returned, cell.valid)}</span>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          {totals ? (
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50/60 font-semibold text-slate-900">
                <td className="px-4 py-3 text-left sm:px-5">Итого за период</td>
                <td className={TD}>{formatNumber(totals.registrations)}</td>
                <td className={TD}>{formatNumber(totals.excluded)}</td>
                <td className={TD}>{formatNumber(totals.valid)}</td>
                <td className={TD}>
                  {noActivity ? (
                    "—"
                  ) : (
                    <>
                      {formatNumber(totals.returned)}
                      <span className="block text-[11px] font-normal text-slate-400">{formatPercent(totals.returned, totals.valid)}</span>
                    </>
                  )}
                </td>
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </TableShell>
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

export function TicketsTable({
  data,
  country,
  loading,
  stale,
  failed,
}: {
  data: AppMetricsTickets | null;
  country: AnalyticsCountry;
  loading: boolean;
  stale: boolean;
  failed: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const rows = data ? [...data.rows].reverse() : [];
  const visible = expanded ? rows : rows.slice(0, VISIBLE_ROWS);
  const totals = data ? pickTicketCell(data.totals, country) : null;
  const groupBy = data?.group_by ?? "week";
  const currencies = data?.currencies ?? { kz: "KZT", uz: "UZS" };

  function exportCsv() {
    if (!data || !totals) return;
    const money = (cells: { kz: AppMetricsTicketCell; uz: AppMetricsTicketCell }) =>
      country === "all"
        ? [Math.round(cells.kz.money), Math.round(cells.uz.money)]
        : [Math.round(cells[country].money)];
    const moneyHeaders =
      country === "all"
        ? [`Сумма заказов с билетами, ${currencyLabel(currencies.kz || "KZT")}`, `Сумма заказов с билетами, ${currencyLabel(currencies.uz || "UZS")}`]
        : [`Сумма заказов с билетами, ${currencyLabel(currencies[country])}`];
    const lines = data.rows.map((row) => {
      const cell = pickTicketCell(row, country);
      return [formatPeriodPlain(row.period_start, row.period_end, groupBy), cell.buyers, cell.tickets, ...money(row)];
    });
    downloadCsv(`tickets-${country}-${groupBy}-${data.start_date}-${data.end_date}.csv`, [
      ["Период", "Покупатели", "Билеты", ...moneyHeaders],
      ...lines,
      ["Итого за период", totals.buyers, totals.tickets, ...money(data.totals)],
    ]);
  }

  return (
    <TableShell
      title="Билеты по периодам"
      description={`${COUNTRY_NAMES[country][0].toUpperCase()}${COUNTRY_NAMES[country].slice(1)}`}
      freshness={data ? `Данные на ${formatShortDateTime(data.generated_at)}` : ""}
      loading={loading && data === null}
      stale={stale}
      empty={data !== null && rows.length === 0}
      failed={failed && data === null}
      canExport={data !== null && rows.length > 0 && !stale}
      onExport={exportCsv}
      note="Билеты, купленные через мобильное приложение. Покупатель — уникальный гость: в строке «Итого» он посчитан один раз за весь период, поэтому покупатели по строкам не складываются. Билеты и сумма даны без вычета возвратов; сумма — стоимость заказов, в которых есть билеты. Время местное."
      footer={<ShowAll total={rows.length} expanded={expanded} onToggle={() => setExpanded((value) => !value)} />}
    >
      <div className="overflow-x-auto" tabIndex={0} aria-label="Билеты по периодам">
        <table className="w-full min-w-[600px] text-sm">
          <caption className="sr-only">Продажи билетов по периодам за выбранные даты</caption>
          <thead>
            <tr className="border-b border-slate-100">
              <th scope="col" className={`${TH} sticky left-0 bg-white !text-left`}>Период</th>
              <th scope="col" className={TH}>Покупатели</th>
              <th scope="col" className={TH}>Билеты</th>
              <th scope="col" className={TH}>Сумма</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map((row) => {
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
          {totals && data ? (
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50/60 font-semibold text-slate-900">
                <td className="px-4 py-3 text-left sm:px-5">Итого за период</td>
                <td className={TD}>{formatNumber(totals.buyers)}</td>
                <td className={TD}>{formatNumber(totals.tickets)}</td>
                <td className={TD}><MoneyCell cells={data.totals} currencies={currencies} country={country} /></td>
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </TableShell>
  );
}
