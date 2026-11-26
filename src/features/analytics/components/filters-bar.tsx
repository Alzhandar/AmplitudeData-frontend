"use client";

import { FormEvent, useMemo, useState } from "react";

import { Button } from "@/features/common/components/ui/Button";
import { getTodayIsoDate } from "@/features/common/utils/date";

type FiltersBarProps = {
  startDate: string;
  endDate: string;
  onRangeChange: (start: string, end: string) => void;
  windowHours: 6 | 24;
  onWindowHoursChange: (value: 6 | 24) => void;
  loading: boolean;
  error: string | null;
  lastUpdatedAt: string | null;
  onRefresh: () => void;
};

const QUICK_RANGES = [
  { label: "Сегодня", days: 1 },
  { label: "7 дней", days: 7 },
  { label: "30 дней", days: 30 },
] as const;

function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getQuickRange(days: number): { start: string; end: string } {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1));
  return { start: toLocalIsoDate(start), end: toLocalIsoDate(today) };
}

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

export function FiltersBar({
  startDate,
  endDate,
  onRangeChange,
  windowHours,
  onWindowHoursChange,
  loading,
  error,
  lastUpdatedAt,
  onRefresh,
}: FiltersBarProps) {
  const [draftStart, setDraftStart] = useState(startDate);
  const [draftEnd, setDraftEnd] = useState(endDate);
  const today = getTodayIsoDate();
  const validationError = draftStart > draftEnd ? "Дата начала не может быть позже даты окончания" : null;
  const dirty = draftStart !== startDate || draftEnd !== endDate;
  const updatedAt = useMemo(() => formatUpdatedAt(lastUpdatedAt), [lastUpdatedAt]);

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (validationError || !draftStart || !draftEnd) return;
    onRangeChange(draftStart, draftEnd);
  }

  function applyQuickRange(days: number) {
    const next = getQuickRange(days);
    setDraftStart(next.start);
    setDraftEnd(next.end);
    onRangeChange(next.start, next.end);
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <form onSubmit={applyRange} className="space-y-4">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:flex lg:items-end">
            <label className="block min-w-0">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Начало периода</span>
              <input
                type="date"
                value={draftStart}
                max={draftEnd || today}
                onChange={(event) => setDraftStart(event.target.value)}
                className="h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 lg:w-44"
              />
            </label>

            <label className="block min-w-0">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Конец периода</span>
              <input
                type="date"
                value={draftEnd}
                min={draftStart}
                max={today}
                onChange={(event) => setDraftEnd(event.target.value)}
                className="h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 lg:w-44"
              />
            </label>

            <div className="sm:col-span-2 lg:col-span-1">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Быстрый выбор</span>
              <div className="flex h-11 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                {QUICK_RANGES.map((range) => (
                  <button
                    key={range.days}
                    type="button"
                    onClick={() => applyQuickRange(range.days)}
                    className="h-9 rounded-lg px-3 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-slate-900 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    {range.label}
                  </button>
                ))}
              </div>
            </div>

            <Button
              type="submit"
              variant={dirty && !validationError ? "primary" : "secondary"}
              disabled={!dirty || Boolean(validationError) || loading}
              className="h-11 w-full sm:col-span-2 lg:w-auto"
            >
              Применить
            </Button>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-slate-700">Допуск между событием и визитом</legend>
            <div className="inline-flex h-11 w-full rounded-xl border border-slate-200 bg-slate-50 p-1 sm:w-auto">
              {([6, 24] as const).map((hours) => (
                <button
                  key={hours}
                  type="button"
                  aria-pressed={windowHours === hours}
                  onClick={() => onWindowHoursChange(hours)}
                  className={`min-w-24 rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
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
        </div>

        {validationError ? <p className="text-sm font-medium text-rose-700">{validationError}</p> : null}

        <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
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
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <svg aria-hidden="true" className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M20 11a8 8 0 10-2.34 5.66" strokeLinecap="round" />
              <path d="M20 5v6h-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Обновить
          </button>
        </div>
      </form>
    </div>
  );
}
