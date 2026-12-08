import { AnalyticsCountry } from "../types";

const COUNTRY_LABELS: Record<AnalyticsCountry, string> = {
  kz: "Казахстан",
  uz: "Узбекистан",
  all: "Обе страны",
};

export function ScopeBadge({ country, allCountries = false }: { country?: AnalyticsCountry; allCountries?: boolean }) {
  return (
    <span className="inline-flex min-h-7 items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-600">
      {allCountries ? "Все страны" : COUNTRY_LABELS[country ?? "all"]}
    </span>
  );
}
