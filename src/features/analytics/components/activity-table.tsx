"use client";

import { useMemo, useState } from "react";

import { Skeleton } from "@/features/common/components/ui/Skeleton";
import { formatIsoDate } from "@/features/common/utils/date";
import { DailyActivityItem } from "../types";

type ActivityTableProps = {
  rows: DailyActivityItem[];
  loading: boolean;
  currentPage: number;
  pageSize: number;
  activityDate: string;
  rangeStart: string;
  rangeEnd: string;
  onPageChange: (page: number) => void;
  onSelectRow: (row: DailyActivityItem) => void;
  selectedRowKey: string | null;
};

function formatAlmatyTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Almaty",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function buildRowKey(row: DailyActivityItem): string {
  return `${row.user_id || ""}-${row.device_id || ""}-${row.phone_number || ""}`;
}

function formatDeviceName(row: DailyActivityItem): string {
  const model = String(row.device_model || "").trim();
  const brand = String(row.device_brand || "").trim();
  const manufacturer = String(row.device_manufacturer || "").trim();
  if (model) return model;
  if (brand && manufacturer && brand.toLowerCase() !== manufacturer.toLowerCase()) return `${brand} (${manufacturer})`;
  return brand || manufacturer || row.device_id || "—";
}

function matchesSearch(row: DailyActivityItem, search: string): boolean {
  const haystack = [
    row.phone_number,
    row.user_id,
    row.device_id,
    row.device_model,
    row.device_brand,
    row.device_manufacturer,
    row.platform,
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("ru-RU");
  return haystack.includes(search.toLocaleLowerCase("ru-RU"));
}

function EmptyState({ search }: { search: string }) {
  return (
    <div className="flex flex-col items-center px-5 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.7">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 19V9m5 10V5m5 14v-7m5 7V3" />
        </svg>
      </div>
      <p className="mt-3 text-sm font-semibold text-slate-800">
        {search ? "Ничего не найдено" : "За эту дату активности нет"}
      </p>
      <p className="mt-1 max-w-sm text-sm text-slate-500">
        {search ? "Попробуйте номер телефона, ID пользователя или модель устройства." : "Выберите другую дату или обновите данные позднее."}
      </p>
    </div>
  );
}

export function ActivityTable({
  rows,
  loading,
  currentPage,
  pageSize,
  activityDate,
  rangeStart,
  rangeEnd,
  onPageChange,
  onSelectRow,
  selectedRowKey,
}: ActivityTableProps) {
  const [search, setSearch] = useState("");
  const filteredRows = useMemo(
    () => (search.trim() ? rows.filter((row) => matchesSearch(row, search.trim())) : rows),
    [rows, search],
  );
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedRows = filteredRows.slice(startIndex, startIndex + pageSize);
  const hasRangeOverride = rangeStart !== rangeEnd;

  return (
    <section aria-labelledby="activity-title" aria-busy={loading} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-200 px-4 py-5 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="activity-title" className="text-base font-semibold text-slate-950">Детализация активности</h2>
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
              {formatIsoDate(activityDate)}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {hasRangeOverride
              ? "Таблица показывает последний день выбранного периода. Сводные карточки выше рассчитаны за весь период."
              : "Список пользователей и устройств за выбранный день."}
          </p>
        </div>

        <label className="relative block w-full lg:w-80">
          <span className="sr-only">Найти пользователя или устройство</span>
          <svg aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              onPageChange(1);
            }}
            placeholder="Телефон, ID или устройство"
            className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 hover:border-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          />
        </label>
      </div>

      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 sm:px-6">
        <p className="text-sm text-slate-600" aria-live="polite">
          {loading ? "Загрузка…" : `${filteredRows.length.toLocaleString("ru-RU")} ${search ? "найдено" : "записей"}`}
        </p>
        <p className="text-xs font-medium text-slate-500">Часовой пояс: Алматы (UTC+5)</p>
      </div>

      <div className="md:hidden">
        {loading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-36 w-full rounded-xl" />)}
          </div>
        ) : paginatedRows.length === 0 ? (
          <EmptyState search={search} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {paginatedRows.map((row) => {
              const rowKey = buildRowKey(row);
              const selected = rowKey === selectedRowKey;
              return (
                <li key={`${row.device_id}-${row.last_seen}`} className={`p-4 ${selected ? "bg-indigo-50/70" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{row.phone_number || row.user_id || "Не идентифицирован"}</p>
                      <p className="mt-1 truncate text-sm text-slate-600">{formatDeviceName(row)}</p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                      {row.visits_count.toLocaleString("ru-RU")} виз.
                    </span>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Платформа</dt>
                      <dd className="mt-0.5 font-medium text-slate-700">{row.platform || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Последняя активность</dt>
                      <dd className="mt-0.5 font-medium text-slate-700">{formatAlmatyTime(row.last_seen)}</dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    onClick={() => onSelectRow(row)}
                    className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    Открыть историю
                    <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8">
                      <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="hidden overflow-x-auto md:block" tabIndex={0} aria-label="Таблица активности пользователей">
        <table className="min-w-[900px] w-full text-sm">
          <caption className="sr-only">Активность пользователей за {formatIsoDate(activityDate)}</caption>
          <thead className="bg-white">
            <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th scope="col" className="px-6 py-3.5">Пользователь</th>
              <th scope="col" className="px-6 py-3.5">Устройство</th>
              <th scope="col" className="px-6 py-3.5">Платформа</th>
              <th scope="col" className="px-6 py-3.5 text-right">Визиты</th>
              <th scope="col" className="px-6 py-3.5">Последняя активность</th>
              <th scope="col" className="px-6 py-3.5"><span className="sr-only">Действие</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              Array.from({ length: 7 }).map((_, index) => (
                <tr key={index}>
                  <td className="px-6 py-4"><Skeleton className="h-4 w-32" /></td>
                  <td className="px-6 py-4"><Skeleton className="h-4 w-28" /></td>
                  <td className="px-6 py-4"><Skeleton className="h-4 w-16" /></td>
                  <td className="px-6 py-4"><Skeleton className="ml-auto h-4 w-8" /></td>
                  <td className="px-6 py-4"><Skeleton className="h-4 w-32" /></td>
                  <td className="px-6 py-4"><Skeleton className="h-9 w-24" /></td>
                </tr>
              ))
            ) : paginatedRows.length === 0 ? (
              <tr><td colSpan={6}><EmptyState search={search} /></td></tr>
            ) : (
              paginatedRows.map((row) => {
                const selected = buildRowKey(row) === selectedRowKey;
                return (
                  <tr key={`${row.device_id}-${row.last_seen}`} className={`transition hover:bg-slate-50 ${selected ? "bg-indigo-50/70" : ""}`}>
                    <th scope="row" className="px-6 py-4 text-left font-semibold text-slate-900">{row.phone_number || row.user_id || "—"}</th>
                    <td className="px-6 py-4 text-slate-600">{formatDeviceName(row)}</td>
                    <td className="px-6 py-4 text-slate-600">{row.platform || "—"}</td>
                    <td className="px-6 py-4 text-right font-semibold tabular-nums text-indigo-700">{row.visits_count.toLocaleString("ru-RU")}</td>
                    <td className="px-6 py-4 text-slate-700">{formatAlmatyTime(row.last_seen)}</td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectRow(row)}
                        className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      >
                        История
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!loading && filteredRows.length > 0 ? (
        <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-sm text-slate-500">
            {startIndex + 1}–{Math.min(startIndex + pageSize, filteredRows.length)} из {filteredRows.length.toLocaleString("ru-RU")}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              className="h-10 flex-1 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Назад
            </button>
            <span className="flex h-10 min-w-20 items-center justify-center rounded-xl bg-slate-100 px-3 text-sm font-semibold text-slate-700">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
              className="h-10 flex-1 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Вперёд
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
