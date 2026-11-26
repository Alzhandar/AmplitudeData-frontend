"use client";

import { ReactNode, useState } from "react";

import { Skeleton } from "@/features/common/components/ui/Skeleton";
import { getTodayIsoDate } from "@/features/common/utils/date";
import {
  downloadCsv,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPeriod,
  formatPeriodPlain,
  formatShortDate,
  formatShortDateTime,
} from "../app-metrics-format";
import { useAppMetricsRegistrations, useAppMetricsTickets } from "../hooks";
import { AppMetricsGroupBy, AppMetricsRegistrationRow, AppMetricsTicketRow } from "../types";
import { ErrorBanner } from "./error-banner";

type Tab = "registrations" | "tickets";
type Country = "kz" | "uz";

const VISIBLE_ROWS = 12;
const TABS: { value: Tab; label: string }[] = [
  { value: "registrations", label: "Регистрации" },
  { value: "tickets", label: "Билеты" },
];
const GROUPS: { value: AppMetricsGroupBy; label: string }[] = [
  { value: "week", label: "По неделям" },
  { value: "month", label: "По месяцам" },
];
const COUNTRIES: { value: Country; label: string }[] = [
  { value: "kz", label: "Казахстан" },
  { value: "uz", label: "Узбекистан" },
];

function periodWord(count: number, groupBy: AppMetricsGroupBy): string {
  const forms = groupBy === "week" ? ["неделю", "недели", "недель"] : ["месяц", "месяца", "месяцев"];
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} ${forms[0]}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} ${forms[1]}`;
  return `${count} ${forms[2]}`;
}

/** Строки идут от новых к старым: убираем пустой «хвост» до первой покупки (например, Узбекистан до открытия парка). */
function trimEmptyHistory(rows: AppMetricsTicketRow[], country: Country): AppMetricsTicketRow[] {
  let last = -1;
  rows.forEach((row, index) => {
    if (row[country].tickets > 0 || row[country].buyers > 0) last = index;
  });
  return last === -1 ? [] : rows.slice(0, last + 1);
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex h-11 rounded-xl border border-slate-200 bg-slate-50 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={[
            "rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
            option.value === value ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:text-slate-700",
          ].join(" ")}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function KpiTile({ label, value, hint, loading }: { label: string; value: ReactNode; hint?: ReactNode; loading: boolean }) {
  return (
    <div className="min-w-0 px-5 py-5">
      <p className="text-sm font-medium text-slate-600">{label}</p>
      {loading ? (
        <>
          <Skeleton className="mt-2 h-8 w-24" />
          <Skeleton className="mt-2 h-3.5 w-32" />
        </>
      ) : (
        <>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{value}</p>
          {hint ? <p className="mt-2 text-sm leading-5 text-slate-500">{hint}</p> : null}
        </>
      )}
    </div>
  );
}

function PeriodCell({ start, end, groupBy, inProgress }: { start: string; end: string; groupBy: AppMetricsGroupBy; inProgress: boolean }) {
  const { main, year } = formatPeriod(start, end, groupBy);
  return (
    <th scope="row" className="sticky left-0 whitespace-nowrap bg-white px-4 py-3 text-left font-normal group-hover:bg-slate-50 sm:px-5">
      <span className="text-sm font-medium text-slate-800">{main}</span>
      <span className="block sm:inline">
        <span className="text-xs text-slate-400 sm:ml-2">{year}</span>
        {inProgress ? (
          <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">идёт</span>
        ) : null}
      </span>
    </th>
  );
}

const TH = "px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-5";
const TD = "px-1.5 py-3 text-right tabular-nums text-slate-700 sm:px-5";

function TableSkeleton() {
  return (
    <div className="space-y-3 px-5 py-4" aria-hidden="true">
      {Array.from({ length: 6 }).map((_, index) => (
        <Skeleton key={index} className="h-6 w-full" />
      ))}
    </div>
  );
}

function TrendBars({
  title,
  points,
  formatValue = formatNumber,
}: {
  title: string;
  points: { label: string; value: number }[];
  formatValue?: (value: number) => string;
}) {
  const max = Math.max(...points.map((point) => point.value), 1);
  const width = 720;
  const plotLeft = 54;
  const plotRight = 708;
  const plotTop = 12;
  const plotBottom = 150;
  const plotHeight = plotBottom - plotTop;
  const chartPoints = points.map((point, index) => ({
    ...point,
    x: points.length === 1 ? (plotLeft + plotRight) / 2 : plotLeft + (index / (points.length - 1)) * (plotRight - plotLeft),
    y: plotBottom - (point.value / max) * plotHeight,
  }));
  const linePath = chartPoints.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
  const areaPath = chartPoints.length > 0
    ? `M ${chartPoints[0].x} ${plotBottom} L ${chartPoints.map((point) => `${point.x} ${point.y}`).join(" L ")} L ${chartPoints[chartPoints.length - 1].x} ${plotBottom} Z`
    : "";
  const middleIndex = Math.floor((points.length - 1) / 2);

  return (
    <section aria-label={title} className="border-b border-slate-100 px-5 py-5 sm:px-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
          <p className="mt-0.5 text-sm text-slate-500">Последние {points.length} завершённых и текущих периодов</p>
        </div>
        <span className="hidden items-center gap-2 text-xs font-medium text-slate-500 sm:flex">
          <span className="h-0.5 w-5 bg-indigo-500" />
          выбранная страна
        </span>
      </div>
      <div role="img" aria-label={`${title}: ${points.map((point) => `${point.label} — ${formatValue(point.value)}`).join(", ")}`}>
        <svg aria-hidden="true" className="h-48 w-full overflow-visible" viewBox={`0 0 ${width} 180`} preserveAspectRatio="none">
          <defs>
            <linearGradient id="app-metrics-trend-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {[plotTop, (plotTop + plotBottom) / 2, plotBottom].map((y) => (
            <line key={y} x1={plotLeft} y1={y} x2={plotRight} y2={y} stroke="#e2e8f0" strokeWidth="1" strokeDasharray="4 5" />
          ))}
          <text x="0" y={plotTop + 4} fill="#64748b" fontSize="11">{formatValue(max)}</text>
          <text x="0" y={(plotTop + plotBottom) / 2 + 4} fill="#64748b" fontSize="11">{formatValue(max / 2)}</text>
          <text x="26" y={plotBottom + 4} fill="#64748b" fontSize="11">0</text>
          <path d={areaPath} fill="url(#app-metrics-trend-fill)" />
          <path d={linePath} fill="none" stroke="#6366f1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {chartPoints.map((point, index) => (
            <circle key={`${point.label}-${index}`} cx={point.x} cy={point.y} r={index === chartPoints.length - 1 ? 4.5 : 2.5} fill="#fff" stroke="#6366f1" strokeWidth="2" vectorEffect="non-scaling-stroke">
              <title>{point.label}: {formatValue(point.value)}</title>
            </circle>
          ))}
          {chartPoints.length > 0 ? (
            <>
              <text x={plotLeft} y="174" fill="#64748b" fontSize="11" textAnchor="start">{chartPoints[0].label}</text>
              <text x={chartPoints[middleIndex].x} y="174" fill="#64748b" fontSize="11" textAnchor="middle">{chartPoints[middleIndex].label}</text>
              <text x={plotRight} y="174" fill="#64748b" fontSize="11" textAnchor="end">{chartPoints[chartPoints.length - 1].label}</text>
            </>
          ) : null}
        </svg>
      </div>
    </section>
  );
}

function EmptyMetrics({ tab, country }: { tab: Tab; country: Country }) {
  const countryLabel = country === "kz" ? "Казахстану" : "Узбекистану";
  return (
    <div className="flex flex-col items-center px-5 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        <svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M4 19V9m5 10V5m5 14v-7m5 7V3" strokeLinecap="round" />
        </svg>
      </div>
      <p className="mt-3 text-sm font-semibold text-slate-800">
        {tab === "tickets" ? "Продаж пока нет" : "Регистрации пока не найдены"}
      </p>
      <p className="mt-1 max-w-md text-sm text-slate-500">Нет данных по {countryLabel} для выбранной группировки.</p>
    </div>
  );
}

export function AppMetricsBlock() {
  const [tab, setTab] = useState<Tab>("registrations");
  const [groupBy, setGroupBy] = useState<AppMetricsGroupBy>("week");
  const [country, setCountry] = useState<Country>("kz");
  const [showAll, setShowAll] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const registrations = useAppMetricsRegistrations(groupBy, tab === "registrations");
  const tickets = useAppMetricsTickets(groupBy, tab === "tickets");
  const active = tab === "registrations" ? registrations : tickets;

  // Новые периоды сверху; по умолчанию показываем последние 12.
  const registrationRows: AppMetricsRegistrationRow[] = registrations.data ? [...registrations.data.rows].reverse() : [];
  const ticketRows: AppMetricsTicketRow[] = tickets.data ? trimEmptyHistory([...tickets.data.rows].reverse(), country) : [];
  const allRows = tab === "registrations" ? registrationRows : ticketRows;
  const visibleCount = showAll ? allRows.length : Math.min(VISIBLE_ROWS, allRows.length);

  const regVisible = registrationRows.slice(0, visibleCount);
  const regSum = regVisible.reduce(
    (acc, row) => {
      const cell = row[country];
      return {
        total: acc.total + cell.registrations,
        excluded: acc.excluded + cell.excluded,
        valid: acc.valid + cell.valid,
        returned: acc.returned + cell.returned,
      };
    },
    { total: 0, excluded: 0, valid: 0, returned: 0 },
  );
  const regLastFull = registrationRows.find((row) => !row.in_progress);
  const noActivity = registrations.data !== null && registrations.data.activity_through === null;

  const ticketVisible = ticketRows.slice(0, visibleCount);
  const ticketSum = ticketVisible.reduce(
    (acc, row) => ({ tickets: acc.tickets + row[country].tickets, money: acc.money + row[country].money }),
    { tickets: 0, money: 0 },
  );
  const ticketLastFull = ticketRows.find((row) => !row.in_progress);
  const currency = tickets.data?.currencies[country] ?? "";
  const registrationTrend = registrationRows.slice(0, VISIBLE_ROWS).reverse().map((row) => ({
    label: formatPeriod(row.period_start, row.period_end, groupBy).main,
    value: row[country].valid,
  }));
  const ticketTrend = ticketRows.slice(0, VISIBLE_ROWS).reverse().map((row) => ({
    label: formatPeriod(row.period_start, row.period_end, groupBy).main,
    value: row[country].tickets,
  }));

  const notSynced = tab === "registrations" && registrations.data !== null && registrations.data.registrations_synced_at === null;
  const loading = active.loading || (active.data === null && !active.error);
  const showTable = !active.error && !notSynced;
  const exportReady = Boolean(active.data && active.data.group_by === groupBy && !active.loading && !active.error && !notSynced && allRows.length > 0);

  function handleGroupChange(value: AppMetricsGroupBy) {
    setGroupBy(value);
    setShowAll(false);
    setShowDetails(false);
  }

  function handleExport() {
    const stamp = getTodayIsoDate();
    if (tab === "registrations" && registrations.data) {
      const rows = registrationRows.map((row) => {
        const cell = row[country];
        return [
          formatPeriodPlain(row.period_start, row.period_end, groupBy),
          cell.registrations,
          cell.excluded,
          cell.excluded_devices,
          cell.valid,
          noActivity ? "" : cell.returned,
          noActivity || cell.valid === 0 ? "" : ((cell.returned / cell.valid) * 100).toFixed(1).replace(".", ","),
        ];
      });
      downloadCsv(`registrations-${country}-${groupBy}-${stamp}.csv`, [
        ["Период", "Всего", "Исключено (устройства сотрудников)", "Устройств сотрудников", "Валидных", "Были активны позже", "Доля активных позже от валидных, %"],
        ...rows,
      ]);
    }
    if (tab === "tickets" && tickets.data) {
      const rows = ticketRows.map((row) => [
        formatPeriodPlain(row.period_start, row.period_end, groupBy),
        row[country].buyers,
        row[country].tickets,
        Math.round(row[country].money),
      ]);
      downloadCsv(`tickets-${country}-${groupBy}-${stamp}.csv`, [
        ["Период", "Покупатели", "Билеты", `Сумма заказов с билетами, ${currency}`],
        ...rows,
      ]);
    }
  }

  let freshness = "";
  if (tab === "registrations" && registrations.data) {
    const { registrations_synced_at: syncedAt, activity_through: through } = registrations.data;
    freshness = [
      syncedAt ? `Регистрации загружены ${formatShortDateTime(syncedAt)}` : "",
      through ? `события Amplitude по ${formatShortDate(through)}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
  } else if (tab === "tickets" && tickets.data) {
    freshness = `Данные на ${formatShortDateTime(tickets.data.generated_at)}`;
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
            <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8">
              <path d="M4 16l5-5 4 4 7-8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M15 7h5v5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-950">Показатели по периодам</h2>
            <p className="mt-0.5 text-sm text-slate-500">Валидные регистрации и билеты по странам</p>
            {freshness ? <p className="mt-1 text-xs font-medium text-slate-500">{freshness}</p> : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={active.reload}
            disabled={active.loading}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <svg aria-hidden="true" className={`h-4 w-4 ${active.loading ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M20 11a8 8 0 10-2.34 5.66" strokeLinecap="round" />
              <path d="M20 5v6h-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Обновить
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={!exportReady}
            title="Выгрузить всю доступную историю"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 19h14" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Вся история, CSV
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
        <div role="tablist" aria-label="Тип метрики" className="inline-flex h-11 w-full rounded-xl border border-slate-200 bg-white p-1 sm:w-auto">
          {TABS.map((item) => (
            <button
              key={item.value}
              id={`app-metrics-tab-${item.value}`}
              type="button"
              role="tab"
              aria-selected={tab === item.value}
              aria-controls={`app-metrics-panel-${item.value}`}
              tabIndex={tab === item.value ? 0 : -1}
              onClick={() => { setTab(item.value); setShowAll(false); setShowDetails(false); }}
              className={[
                "flex-1 rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:flex-none",
                tab === item.value ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
              ].join(" ")}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Segmented options={COUNTRIES} value={country} onChange={setCountry} label="Страна" />
          <Segmented options={GROUPS} value={groupBy} onChange={handleGroupChange} label="Группировка" />
        </div>
      </div>

      {active.error ? (
        <div className="flex flex-wrap items-center gap-3 px-5 py-4">
          <div className="flex-1"><ErrorBanner message={active.error} /></div>
          <button
            type="button"
            onClick={active.reload}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            Повторить
          </button>
        </div>
      ) : null}

      {notSynced ? (
        <p className="bg-amber-50 px-5 py-6 text-sm font-medium text-amber-900" role="status">
          Регистрации ещё не загружены из приложения. Данные появятся после первой синхронизации (она запускается автоматически каждые 30 минут).
        </p>
      ) : null}

      {showTable && tab === "registrations" ? (
        <div
          id="app-metrics-panel-registrations"
          role="tabpanel"
          aria-labelledby="app-metrics-tab-registrations"
        >
          {!loading && registrationRows.length === 0 ? (
            <EmptyMetrics tab="registrations" country={country} />
          ) : (
          <>
          {noActivity ? (
            <p className="border-b border-amber-100 bg-amber-50 px-5 py-3 text-sm text-amber-900">
              События Amplitude ещё не загружены, поэтому показатель последующей активности пока пуст. Загрузка запускается автоматически каждые 30 минут.
            </p>
          ) : null}
          <div className="grid divide-y divide-slate-100 border-b border-slate-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4">
            <KpiTile
              loading={loading}
              label="Валидные регистрации"
              value={formatNumber(regSum.valid)}
              hint={`за ${periodWord(regVisible.length, groupBy)}`}
            />
            <KpiTile
              loading={loading}
              label="Были активны позже"
              value={noActivity ? "—" : formatNumber(regSum.returned)}
              hint={noActivity ? undefined : `${formatPercent(regSum.returned, regSum.valid)} валидных · накопительный показатель`}
            />
            <KpiTile
              loading={loading}
              label="Исключено"
              value={formatNumber(regSum.excluded)}
              hint={`${formatPercent(regSum.excluded, regSum.total)} от всех · устройства сотрудников`}
            />
            <KpiTile
              loading={loading}
              label={groupBy === "week" ? "Последняя полная неделя" : "Последний полный месяц"}
              value={regLastFull ? formatNumber(regLastFull[country].valid) : "—"}
              hint={
                regLastFull
                  ? `${formatPeriodPlain(regLastFull.period_start, regLastFull.period_end, groupBy)}${
                      noActivity ? "" : ` · активны позже ${formatNumber(regLastFull[country].returned)}`
                    }`
                  : undefined
              }
            />
          </div>

          {!loading && registrationTrend.length > 0 ? (
            <TrendBars title="Динамика валидных регистраций" points={registrationTrend} />
          ) : null}

          {!loading ? (
            <div className="border-b border-slate-100 px-5 py-3 sm:px-6">
              <button
                type="button"
                aria-expanded={showDetails}
                onClick={() => setShowDetails((value) => !value)}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                {showDetails ? "Скрыть таблицу" : "Показать таблицу по периодам"}
                <svg aria-hidden="true" className={`h-4 w-4 transition ${showDetails ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          ) : null}

          {showDetails && loading ? <TableSkeleton /> : null}
          {showDetails && !loading ? (
            <>
            <div className="overflow-x-auto" tabIndex={0} aria-label="История регистраций по периодам">
              <table className="min-w-[720px] w-full text-sm">
                <caption className="sr-only">Регистрации по периодам для выбранной страны</caption>
                <thead>
                  <tr className="border-b border-slate-100">
                    <th scope="col" className={`${TH} sticky left-0 bg-white !text-left`}>Период</th>
                    <th scope="col" className={TH}>Всего</th>
                    <th scope="col" className={TH} title="Регистрации с устройств сотрудников">
                      <span className="sm:hidden">Искл.</span>
                      <span className="hidden sm:inline">Исключено</span>
                    </th>
                    <th scope="col" className={TH}>Валидных</th>
                    <th scope="col" className={TH} title="Валидные регистрации, после которых было событие в Amplitude в любой день после дня регистрации">
                      Активны позже
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {regVisible.map((row) => {
                    const cell = row[country];
                    return (
                      <tr key={row.period_start} className="group hover:bg-slate-50">
                        <PeriodCell start={row.period_start} end={row.period_end} groupBy={groupBy} inProgress={row.in_progress} />
                        <td className={TD}>{formatNumber(cell.registrations)}</td>
                        <td className={TD}>
                          {formatNumber(cell.excluded)}
                          {cell.excluded_devices > 0 ? (
                            <span className="block text-[11px] text-slate-400">{cell.excluded_devices} устр.</span>
                          ) : null}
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
                <tfoot>
                  <tr className="border-t border-slate-200 bg-slate-50/60 font-semibold text-slate-900">
                    <td className="px-1.5 py-3 text-left sm:px-5">Итого за {periodWord(regVisible.length, groupBy)}</td>
                    <td className={TD}>{formatNumber(regSum.total)}</td>
                    <td className={TD}>{formatNumber(regSum.excluded)}</td>
                    <td className={TD}>{formatNumber(regSum.valid)}</td>
                    <td className={TD}>
                      {noActivity ? (
                        "—"
                      ) : (
                        <>
                          {formatNumber(regSum.returned)}
                          <span className="block text-[11px] font-normal text-slate-400">{formatPercent(regSum.returned, regSum.valid)}</span>
                        </>
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="border-t border-slate-100 px-5 py-3 text-xs leading-relaxed text-slate-500">
              Исключены регистрации с устройств сотрудников: iPhone, на котором за неделю создано 5 и более аккаунтов. Валидные — все остальные.
              «Активны позже» означает любое событие после дня регистрации. Это накопительный показатель, а не D1/D7 retention: у старых периодов окно наблюдения длиннее.
              Неделя — с понедельника по воскресенье.
            </p>
            </>
          ) : null}
          </>
          )}
        </div>
      ) : null}

      {showTable && tab === "tickets" ? (
        <div
          id="app-metrics-panel-tickets"
          role="tabpanel"
          aria-labelledby="app-metrics-tab-tickets"
        >
          {!loading && ticketRows.length === 0 ? (
            <EmptyMetrics tab="tickets" country={country} />
          ) : (
          <>
          <div className="grid divide-y divide-slate-100 border-b border-slate-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <KpiTile
              loading={loading}
              label="Билеты"
              value={formatNumber(ticketSum.tickets)}
              hint={`за ${periodWord(ticketVisible.length, groupBy)}`}
            />
            <KpiTile
              loading={loading}
              label="Сумма заказов с билетами"
              value={formatMoney(ticketSum.money, currency)}
              hint={`за ${periodWord(ticketVisible.length, groupBy)}`}
            />
            <KpiTile
              loading={loading}
              label={groupBy === "week" ? "Покупатели за полную неделю" : "Покупатели за полный месяц"}
              value={ticketLastFull ? formatNumber(ticketLastFull[country].buyers) : "—"}
              hint={ticketLastFull ? formatPeriodPlain(ticketLastFull.period_start, ticketLastFull.period_end, groupBy) : undefined}
            />
          </div>

          {!loading && ticketTrend.length > 0 ? (
            <TrendBars title="Динамика продаж билетов" points={ticketTrend} />
          ) : null}

          {!loading ? (
            <div className="border-b border-slate-100 px-5 py-3 sm:px-6">
              <button
                type="button"
                aria-expanded={showDetails}
                onClick={() => setShowDetails((value) => !value)}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                {showDetails ? "Скрыть таблицу" : "Показать таблицу по периодам"}
                <svg aria-hidden="true" className={`h-4 w-4 transition ${showDetails ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          ) : null}

          {showDetails && loading ? <TableSkeleton /> : null}
          {showDetails && !loading ? (
            <>
            <div className="overflow-x-auto" tabIndex={0} aria-label="История продаж билетов по периодам">
              <table className="min-w-[640px] w-full text-sm">
                <caption className="sr-only">Продажи билетов по периодам для выбранной страны</caption>
                <thead>
                  <tr className="border-b border-slate-100">
                    <th scope="col" className={`${TH} sticky left-0 bg-white !text-left`}>Период</th>
                    <th scope="col" className={TH}>Покупатели</th>
                    <th scope="col" className={TH}>Билеты</th>
                    <th scope="col" className={TH}>Сумма</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ticketVisible.map((row) => (
                    <tr key={row.period_start} className="group hover:bg-slate-50">
                      <PeriodCell start={row.period_start} end={row.period_end} groupBy={groupBy} inProgress={row.in_progress} />
                      <td className={TD}>{formatNumber(row[country].buyers)}</td>
                      <td className={`${TD} font-semibold text-slate-900`}>{formatNumber(row[country].tickets)}</td>
                      <td className={TD}>{formatMoney(row[country].money, currency)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 bg-slate-50/60 font-semibold text-slate-900">
                    <td className="px-1.5 py-3 text-left sm:px-5">Итого за {periodWord(ticketVisible.length, groupBy)}</td>
                    <td className={`${TD} font-normal text-slate-400`} title="Покупателей нельзя складывать: один гость мог купить в разные периоды">—</td>
                    <td className={TD}>{formatNumber(ticketSum.tickets)}</td>
                    <td className={TD}>{formatMoney(ticketSum.money, currency)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="border-t border-slate-100 px-5 py-3 text-xs leading-relaxed text-slate-500">
              Билеты, купленные через мобильное приложение. Покупатель — уникальный гость в периоде. Билеты и сумма даны без вычета возвратов;
              сумма — стоимость заказов, в которых есть билеты. Неделя — с понедельника по воскресенье по местному времени.
            </p>
            </>
          ) : null}
          </>
          )}
        </div>
      ) : null}

      {showTable && showDetails && !loading && allRows.length > VISIBLE_ROWS ? (
        <div className="border-t border-slate-100 px-5 py-3">
          <button
            type="button"
            onClick={() => setShowAll((value) => !value)}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
          >
            {showAll ? `Показать только последние ${VISIBLE_ROWS}` : `Показать все периоды (${allRows.length})`}
          </button>
        </div>
      ) : null}
    </article>
  );
}
