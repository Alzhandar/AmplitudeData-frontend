"use client";

import { useMemo } from "react";

type FiltersBarProps = {
  windowHours: 6 | 24;
  onWindowHoursChange: (value: 6 | 24) => void;
  loading: boolean;
  error: string | null;
  lastUpdatedAt: string | null;
  onRefresh: () => void;
};

function formatUpdatedAt(value: string | null): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

/** Settings of the presence summary only; the period itself is chosen once for the whole page. */
export function FiltersBar({ windowHours, onWindowHoursChange, loading, error, lastUpdatedAt, onRefresh }: FiltersBarProps) {
  const updatedAt = useMemo(() => formatUpdatedAt(lastUpdatedAt), [lastUpdatedAt]);

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between sm:p-5">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-slate-700">Допуск между событием и визитом</legend>
        <div className="inline-flex h-11 w-full rounded-xl border border-slate-200 bg-slate-50 p-1 sm:w-auto">
          {([6, 24] as const).map((hours) => (
            <button
              key={hours}
              type="button"
              aria-pressed={windowHours === hours}
              onClick={() => onWindowHoursChange(hours)}
              className={`min-w-24 flex-1 rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:flex-none ${
                windowHours === hours
                  ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ± {hours} ч
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <div className="flex min-w-0 items-center gap-2" role="status" aria-live="polite">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              loading ? "animate-pulse bg-amber-500" : error ? "bg-rose-600" : "bg-emerald-600"
            }`}
          />
          <p className="text-sm text-slate-600">
            {loading
              ? "Обновляем данные…"
              : error
                ? "Не удалось обновить сводку"
                : updatedAt
                  ? `Данные загружены ${updatedAt}`
                  : "Данные готовы"}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <svg aria-hidden="true" className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M20 11a8 8 0 10-2.34 5.66" strokeLinecap="round" />
            <path d="M20 5v6h-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Обновить
        </button>
      </div>
    </div>
  );
}
