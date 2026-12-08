"use client";

import { Segmented } from "./Segmented";
import { DateRangePicker } from "./DateRangePicker";
import { DateRange } from "../period";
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

/** Period is global; country intentionally scopes only commerce and coupon data. */
export function GlobalFilters({ country, onCountryChange, range, onRangeChange, today }: GlobalFiltersProps) {
  return (
    <section
      aria-label="Фильтры страницы"
      className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[auto_auto] sm:items-end lg:grid-cols-[auto_auto_1fr]"
    >
      <Segmented options={COUNTRIES} value={country} onChange={onCountryChange} label="Страна для регистраций, продаж и купонов" />
      <div>
        <p className="mb-1.5 text-sm font-medium text-slate-700">Период для всей аналитики</p>
        <DateRangePicker range={range} today={today} onChange={onRangeChange} />
      </div>
      <p className="text-sm leading-5 text-slate-500 sm:col-span-2 lg:col-span-1 lg:ml-auto lg:max-w-md lg:self-center lg:text-right">
        Период применяется ко всем разделам, кроме возвратов гостей: там когорты всегда идут с января 2026. Страна — к регистрациям, продажам, купонам и возвратам гостей; поведение и визиты считаются по всем странам.
      </p>
    </section>
  );
}
