"use client";

import { KeyboardEvent, useRef } from "react";

import { AnalyticsView } from "../types";

const VIEWS: { value: AnalyticsView; label: string; shortLabel: string }[] = [
  { value: "overview", label: "Обзор", shortLabel: "Обзор" },
  { value: "commerce", label: "Регистрации и продажи", shortLabel: "Продажи" },
  { value: "downloads", label: "Скачивания и удаления", shortLabel: "Скачивания" },
  { value: "coupons", label: "Купоны", shortLabel: "Купоны" },
  { value: "cohorts", label: "Возвраты гостей", shortLabel: "Возвраты" },
  { value: "behavior", label: "Поведение и визиты", shortLabel: "Поведение" },
];

export function AnalyticsViewTabs({ value, onChange }: { value: AnalyticsView; onChange: (value: AnalyticsView) => void }) {
  const refs = useRef<Partial<Record<AnalyticsView, HTMLButtonElement | null>>>({});

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const current = VIEWS.findIndex((item) => item.value === value);
    const nextIndex = event.key === "Home"
      ? 0
      : event.key === "End"
        ? VIEWS.length - 1
        : (current + (event.key === "ArrowRight" ? 1 : -1) + VIEWS.length) % VIEWS.length;
    const next = VIEWS[nextIndex].value;
    onChange(next);
    refs.current[next]?.focus();
    event.preventDefault();
  }

  return (
    <nav aria-label="Разделы аналитики" className="sticky top-0 z-20 -mx-4 overflow-x-auto border-y border-slate-200 bg-slate-50/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:top-0 lg:mx-0 lg:rounded-2xl lg:border lg:bg-white lg:p-1.5 lg:shadow-sm">
      <div role="tablist" aria-label="Содержание аналитики" onKeyDown={onKeyDown} className="flex min-w-max gap-1 lg:min-w-0">
        {VIEWS.map((item) => {
          const selected = item.value === value;
          return (
            <button
              key={item.value}
              ref={(node) => {
                refs.current[item.value] = node;
              }}
              id={`analytics-tab-${item.value}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`analytics-panel-${item.value}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.value)}
              className={`min-h-11 rounded-xl px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 lg:flex-1 ${
                selected ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
              }`}
            >
              <span className="sm:hidden">{item.shortLabel}</span>
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
