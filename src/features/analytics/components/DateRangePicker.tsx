"use client";

import { useEffect, useId, useRef, useState } from "react";

import { formatFullDate, formatMonthTitle, formatRangeShort } from "../app-metrics-format";
import {
  DateRange,
  PERIOD_PRESETS,
  REPORT_START_DATE,
  addMonths,
  countDays,
  daysInMonthOf,
  detectPreset,
  monthStartOf,
  presetRange,
  weekdayMondayFirst,
} from "../period";

type DateRangePickerProps = {
  range: DateRange;
  today: string;
  onChange: (range: DateRange) => void;
};

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

function dayWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} день`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} дня`;
  return `${count} дней`;
}

/** Left of two months, so the range end shows in the right one; never earlier than the report start. */
function firstVisibleMonth(range: DateRange): string {
  const wanted = addMonths(monthStartOf(range.end), -1);
  const earliest = monthStartOf(REPORT_START_DATE);
  return wanted < earliest ? earliest : wanted;
}

function Month({
  month,
  today,
  from,
  to,
  onPick,
  onHover,
}: {
  month: string;
  today: string;
  from: string;
  to: string;
  onPick: (iso: string) => void;
  onHover: (iso: string | null) => void;
}) {
  const blanks = weekdayMondayFirst(month);
  const days = Array.from({ length: daysInMonthOf(month) }, (_, index) => `${month.slice(0, 8)}${String(index + 1).padStart(2, "0")}`);

  return (
    <div className="w-full min-w-[13rem]" onMouseLeave={() => onHover(null)}>
      <p className="mb-2 text-center text-sm font-semibold text-slate-900">{formatMonthTitle(month)}</p>
      <div className="grid grid-cols-7 text-center text-xs font-medium text-slate-400" role="row">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday} className="py-1" role="columnheader" aria-label={weekday}>
            {weekday}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7" role="grid" aria-label={formatMonthTitle(month)}>
        {Array.from({ length: blanks }, (_, index) => (
          <span key={`blank-${index}`} role="presentation" />
        ))}
        {days.map((iso) => {
          const disabled = iso < REPORT_START_DATE || iso > today;
          const inRange = iso >= from && iso <= to;
          const edge = iso === from || iso === to;
          return (
            <button
              key={iso}
              type="button"
              role="gridcell"
              disabled={disabled}
              aria-label={formatFullDate(iso)}
              aria-selected={inRange}
              onClick={() => onPick(iso)}
              onMouseEnter={() => onHover(iso)}
              onFocus={() => onHover(iso)}
              className={[
                "relative h-11 text-sm tabular-nums transition focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:h-9",
                disabled ? "cursor-not-allowed text-slate-300" : "text-slate-800",
                edge ? "rounded-lg bg-indigo-600 font-semibold text-white" : inRange ? "bg-indigo-50 text-indigo-800" : disabled ? "" : "rounded-lg hover:bg-slate-100",
                iso === today && !edge ? "font-semibold text-indigo-700" : "",
              ].join(" ")}
            >
              {Number(iso.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DateRangePicker({ range, today, onChange }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [firstPick, setFirstPick] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [draft, setDraft] = useState<DateRange>(range);
  const [selectionComplete, setSelectionComplete] = useState(true);
  const [month, setMonth] = useState(() => firstVisibleMonth(range));
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const preset = detectPreset(range, today);
  const presetLabel = PERIOD_PRESETS.find((item) => item.value === preset)?.label;
  const lastMonth = monthStartOf(today);
  const canGoBack = month > monthStartOf(REPORT_START_DATE);
  const canGoForward = addMonths(month, 1) < lastMonth;

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus();
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (event.key === "Tab" && panelRef.current) {
        const focusable = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function toggle() {
    if (!open) {
      setFirstPick(null);
      setHover(null);
      setDraft(range);
      setSelectionComplete(true);
      setMonth(firstVisibleMonth(range));
    }
    setOpen((value) => !value);
  }

  function apply(next: DateRange) {
    onChange(next);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function cancel() {
    setDraft(range);
    setFirstPick(null);
    setHover(null);
    setSelectionComplete(true);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function pick(iso: string) {
    if (firstPick === null || selectionComplete) {
      setFirstPick(iso);
      setDraft({ start: iso, end: iso });
      setSelectionComplete(false);
      return;
    }
    setDraft(iso < firstPick ? { start: iso, end: firstPick } : { start: firstPick, end: iso });
    setFirstPick(null);
    setHover(null);
    setSelectionComplete(true);
  }

  const shown: DateRange =
    firstPick === null
      ? draft
      : hover !== null && hover < firstPick
        ? { start: hover, end: firstPick }
        : { start: firstPick, end: hover ?? firstPick };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={toggle}
        className="inline-flex h-11 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 text-sm transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <svg aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M8 3v4M16 3v4M3.5 10h17" strokeLinecap="round" />
        </svg>
        <span className="font-semibold text-slate-900">{presetLabel ?? "Свой период"}</span>
        <span className="text-slate-500">{formatRangeShort(range.start, range.end)}</span>
        <svg aria-hidden="true" className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open ? (
        <>
          <button type="button" aria-label="Закрыть выбор периода" onClick={cancel} className="fixed inset-0 z-[70] bg-slate-950/35 sm:hidden" />
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-modal="true"
            aria-label="Выбор периода"
            className="fixed inset-x-0 bottom-0 z-[80] max-h-[92dvh] overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-4 shadow-2xl sm:absolute sm:bottom-auto sm:left-0 sm:top-full sm:z-50 sm:mt-2 sm:w-[min(92vw,46rem)] sm:rounded-2xl sm:shadow-xl"
          >
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="flex flex-row flex-wrap gap-1.5 sm:w-36 sm:flex-col sm:gap-1">
              {PERIOD_PRESETS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={preset === item.value}
                  onClick={() => apply(presetRange(item.value, today))}
                  className={[
                    "min-h-11 rounded-lg px-3 py-2 text-left text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
                    preset === item.value ? "bg-indigo-50 text-indigo-700" : "text-slate-700 hover:bg-slate-100",
                  ].join(" ")}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="min-w-0 flex-1 border-slate-100 sm:border-l sm:pl-4">
              <div className="flex items-start gap-2">
                <button
                  type="button"
                  aria-label="Предыдущий месяц"
                  disabled={!canGoBack}
                  onClick={() => setMonth(addMonths(month, -1))}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:mt-0.5 sm:h-9 sm:w-9"
                >
                  <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-2">
                  <Month month={month} today={today} from={shown.start} to={shown.end} onPick={pick} onHover={setHover} />
                  <div className="hidden sm:block">
                    <Month month={addMonths(month, 1)} today={today} from={shown.start} to={shown.end} onPick={pick} onHover={setHover} />
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Следующий месяц"
                  disabled={!canGoForward}
                  onClick={() => setMonth(addMonths(month, 1))}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:mt-0.5 sm:h-9 sm:w-9"
                >
                  <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>

              <div className="mt-3 border-t border-slate-100 pt-3">
                <p className="text-center text-xs leading-5 text-slate-500" role="status">
                  {firstPick !== null
                    ? `${formatFullDate(shown.start)} – ${formatFullDate(shown.end)} · выберите вторую дату`
                    : `${formatFullDate(draft.start)} – ${formatFullDate(draft.end)} · ${dayWord(countDays(draft.start, draft.end))}`}
                </p>
                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" onClick={cancel} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
                    Отмена
                  </button>
                  <button type="button" disabled={!selectionComplete} onClick={() => apply(draft)} className="min-h-11 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
                    Применить
                  </button>
                </div>
              </div>
            </div>
          </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
