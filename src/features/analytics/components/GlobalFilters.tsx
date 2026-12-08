"use client";

import { FormEvent, useState } from "react";

import { Button } from "@/features/common/components/ui/Button";
import { Segmented } from "./Segmented";
import { DateRange, PERIOD_PRESETS, REPORT_START_DATE, countDays, detectPreset, presetRange } from "../period";
import { AnalyticsCountry } from "../types";

type GlobalFiltersProps = {
  country: AnalyticsCountry;
  onCountryChange: (country: AnalyticsCountry) => void;
  range: DateRange;
  onRangeChange: (range: DateRange) => void;
  today: string;
};

const COUNTRIES: { value: AnalyticsCountry; label: string; title?: string }[] = [
  { value: "kz", label: "Казахстан" },
  { value: "uz", label: "Узбекистан" },
  { value: "all", label: "Обе", title: "Казахстан и Узбекистан вместе" },
];

function dayWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} день`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} дня`;
  return `${count} дней`;
}

function CustomRange({ range, today, onApply }: { range: DateRange; today: string; onApply: (range: DateRange) => void }) {
  const [draft, setDraft] = useState(range);
  const invalid = !draft.start || !draft.end || draft.start > draft.end;
  const dirty = draft.start !== range.start || draft.end !== range.end;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invalid) onApply(draft);
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-700">С</span>
        <input
          type="date"
          value={draft.start}
          min={REPORT_START_DATE}
          max={draft.end || today}
          onChange={(event) => setDraft({ ...draft, start: event.target.value })}
          className="h-10 w-40 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-700">По</span>
        <input
          type="date"
          value={draft.end}
          min={draft.start || REPORT_START_DATE}
          max={today}
          onChange={(event) => setDraft({ ...draft, end: event.target.value })}
          className="h-10 w-40 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        />
      </label>
      <Button type="submit" variant={dirty && !invalid ? "primary" : "secondary"} disabled={!dirty || invalid} className="h-10">
        Применить
      </Button>
    </form>
  );
}

export function GlobalFilters({ country, onCountryChange, range, onRangeChange, today }: GlobalFiltersProps) {
  const [customOpen, setCustomOpen] = useState(false);
  const preset = detectPreset(range, today);
  const days = countDays(range.start, range.end);
  const showCustom = customOpen || preset === "custom";

  return (
    <section
      aria-label="Фильтры раздела аналитики"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:[@media(min-height:800px)]:sticky xl:[@media(min-height:800px)]:top-3 xl:[@media(min-height:800px)]:z-30"
    >
      <div className="flex flex-col gap-4 xl:flex-row xl:flex-wrap xl:items-end xl:gap-x-6">
        <Segmented options={COUNTRIES} value={country} onChange={onCountryChange} label="Страна" />

        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-sm font-medium text-slate-700">
            Период <span className="font-normal text-slate-500">· {dayWord(days)}</span>
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {PERIOD_PRESETS.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={preset === item.value}
                onClick={() => {
                  setCustomOpen(false);
                  onRangeChange(presetRange(item.value, today));
                }}
                className={[
                  "h-10 rounded-xl border px-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
                  preset === item.value
                    ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                ].join(" ")}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={showCustom}
              aria-expanded={showCustom}
              onClick={() => setCustomOpen((value) => !value)}
              className={[
                "h-10 rounded-xl border px-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
                preset === "custom"
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900",
              ].join(" ")}
            >
              Свой период
            </button>
          </div>
        </fieldset>
      </div>

      {showCustom ? (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <CustomRange key={`${range.start}|${range.end}`} range={range} today={today} onApply={onRangeChange} />
        </div>
      ) : null}
    </section>
  );
}
