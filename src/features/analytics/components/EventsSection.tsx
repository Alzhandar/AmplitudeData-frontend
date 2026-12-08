"use client";

import { useEffect, useState } from "react";

import { Skeleton } from "@/features/common/components/ui/Skeleton";
import { downloadCsv, formatFullDate, formatNumber, formatShortDateTime } from "../app-metrics-format";
import { useAppEvents } from "../hooks";
import { DateRange } from "../period";
import { ErrorBanner } from "./error-banner";
import { ScopeBadge } from "./ScopeBadge";

type EventsSectionProps = {
  range: DateRange;
  enabled: boolean;
};

const SEARCH_DELAY_MS = 400;
const LIMIT_SHORT = 20;
const LIMIT_LONG = 50;

export function EventsSection({ range, enabled }: EventsSectionProps) {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(LIMIT_SHORT);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(text.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text]);

  const events = useAppEvents({ startDate: range.start, endDate: range.end, query: search, limit }, enabled);
  const data = events.data;
  const items = data?.items ?? [];
  const peak = items.reduce((max, item) => Math.max(max, item.count), 0);
  const firstLoad = events.loading && data === null;
  const rangeText = `${formatFullDate(range.start)} – ${formatFullDate(range.end)}`;
  const canShowMore = data !== null && data.matched > LIMIT_SHORT;
  const expanded = limit === LIMIT_LONG;

  function exportCsv() {
    if (!data) return;
    downloadCsv(`events-${data.start_date}-${data.end_date}.csv`, [
      ["Событие", "Название в Amplitude", "Сколько раз"],
      ...data.items.map((item) => [item.label, item.name, item.count]),
    ]);
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-busy={events.loading} aria-label="События в приложении">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-slate-950">События в приложении</h3>
            <ScopeBadge allCountries />
          </div>
          <p className="mt-0.5 text-sm text-slate-500">Сколько раз событие произошло · все страны · {rangeText}</p>
          {data ? <p className="mt-1 text-xs font-medium text-slate-500">Данные на {formatShortDateTime(data.generated_at)}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative block">
            <span className="sr-only">Найти событие</span>
            <svg aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="11" cy="11" r="6" />
              <path d="M20 20l-4.3-4.3" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Найти событие"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:w-64"
            />
          </label>
          <button
            type="button"
            onClick={events.reload}
            disabled={events.loading}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <svg aria-hidden="true" className={`h-4 w-4 ${events.loading ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M20 11a8 8 0 10-2.34 5.66" strokeLinecap="round" />
              <path d="M20 5v6h-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Обновить
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={items.length === 0 || events.stale}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 19h14" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            CSV
          </button>
        </div>
      </div>

      {events.error ? (
        <div className="border-b border-slate-100 px-5 py-3">
          <ErrorBanner message={`События: ${events.error}`} />
        </div>
      ) : null}

      {data?.ranking_basis === "current_week_volume" && data.limited ? (
        <p className="border-b border-amber-100 bg-amber-50 px-5 py-3 text-sm leading-5 text-amber-900 sm:px-6" role="note">
          Показаны наиболее активные сейчас типы событий, посчитанные за выбранный период. Это ограниченный список, а не полный исторический каталог.
        </p>
      ) : null}

      {firstLoad ? (
        <div className="space-y-3 px-5 py-5 sm:px-6" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-7 w-full" />
          ))}
          <p className="pt-1 text-center text-xs text-slate-500">Считаем события в Amplitude — первый раз это занимает до 20 секунд.</p>
        </div>
      ) : data && items.length > 0 ? (
        <div className={events.stale ? "opacity-60 transition-opacity" : "transition-opacity"}>
          <div className="max-h-[28rem] overflow-auto" tabIndex={0} aria-label="События по количеству">
            <ol className="divide-y divide-slate-100">
              {items.map((item, index) => {
                const share = peak > 0 ? Math.max(2, Math.round((item.count / peak) * 100)) : 0;
                const showName = item.label !== item.name;
                return (
                  <li key={item.name} className="relative flex items-center gap-3 px-5 py-2.5 sm:px-6">
                    <span aria-hidden="true" className="absolute inset-y-1 left-0 rounded-r-md bg-[#257de0]/10" style={{ width: `${share}%` }} />
                    <span className="relative w-6 shrink-0 text-right text-xs tabular-nums text-slate-400">{index + 1}</span>
                    <span className="relative min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800" title={item.label}>{item.label}</span>
                      {showName ? <span className="block truncate text-xs text-slate-400" title={item.name}>{item.name}</span> : null}
                    </span>
                    <span className="relative shrink-0 text-sm font-semibold tabular-nums text-slate-900">{formatNumber(item.count)}</span>
                  </li>
                );
              })}
            </ol>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 sm:px-6">
            <p className="text-xs text-slate-500">
              {search ? `Найдено событий: ${formatNumber(data.matched)}. ` : `Всего видов событий: ${formatNumber(data.matched)}. `}
              Показано {formatNumber(items.length)}.
              {data.failed > 0 ? ` Не удалось посчитать: ${formatNumber(data.failed)}.` : ""}
            </p>
            {canShowMore ? (
              <button
                type="button"
                onClick={() => setLimit(expanded ? LIMIT_SHORT : LIMIT_LONG)}
                    className="min-h-11 rounded-lg px-2 text-sm font-medium text-indigo-600 hover:text-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                {expanded ? `Показать только ${LIMIT_SHORT}` : `Показать до ${LIMIT_LONG}`}
              </button>
            ) : null}
          </div>
        </div>
      ) : data ? (
        <p className="px-5 py-12 text-center text-sm text-slate-500">
          {search ? `Событий по запросу «${search}» не найдено.` : "За выбранный период событий нет."}
        </p>
      ) : events.error ? null : (
        <p className="px-5 py-12 text-center text-sm text-slate-500">За выбранный период данных нет.</p>
      )}

      <p className="border-t border-slate-100 px-5 py-3 text-sm leading-6 text-slate-500 sm:px-6">
        Данные из Amplitude: сколько раз событие произошло за период, без разбивки по пользователям. Выбор страны здесь не влияет. Названия, которых нет в справочнике,
        показаны так, как они записаны в Amplitude. Поиск работает по русскому и английскому названию.
      </p>
    </article>
  );
}
