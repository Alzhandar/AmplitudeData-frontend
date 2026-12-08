import { ReactNode } from "react";

import { Skeleton } from "@/features/common/components/ui/Skeleton";
import { PresenceStats } from "../types";

type StatsCardsProps = {
  stats: PresenceStats | null;
  loading: boolean;
};

type MetricCardProps = {
  label: string;
  value: number | null;
  hint: string;
  icon: ReactNode;
  tone: "indigo" | "emerald" | "amber" | "slate";
  loading: boolean;
};

const TONES = {
  indigo: "border-indigo-100 bg-indigo-50 text-indigo-700",
  emerald: "border-emerald-100 bg-emerald-50 text-emerald-700",
  amber: "border-amber-100 bg-amber-50 text-amber-800",
  slate: "border-slate-200 bg-slate-100 text-slate-700",
};

function percent(part: number, total: number): string {
  if (total <= 0) return "0%";
  return `${Math.round((part / total) * 100)}%`;
}

function MetricCard({ label, value, hint, icon, tone, loading }: MetricCardProps) {
  return (
    <article className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-600">{label}</p>
          {loading ? (
            <Skeleton className="mt-3 h-9 w-24" />
          ) : (
            <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              {value === null ? "—" : value.toLocaleString("ru-RU")}
            </p>
          )}
        </div>
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${TONES[tone]}`} aria-hidden="true">
          {icon}
        </div>
      </div>
      {loading ? <Skeleton className="mt-3 h-4 w-4/5" /> : <p className="mt-3 text-sm leading-5 text-slate-500">{hint}</p>}
    </article>
  );
}

export function StatsCards({ stats, loading }: StatsCardsProps) {
  const total = stats?.unique_users_total ?? 0;
  const identified = stats?.identified_users_total ?? stats?.users_with_phone ?? 0;
  const matchedUsers = stats?.users_with_any_matched_event ?? stats?.in_location_users ?? 0;
  const unmatchedUsers = stats?.users_without_any_matched_event ?? stats?.not_in_location_users ?? 0;
  const window = stats?.window_hours ?? 24;
  const matchedEvents = stats?.matched_app_events ?? stats?.matched_visit_records ?? 0;
  const appEvents = stats?.app_events_total ?? 0;
  const bigdataVisits = stats?.bigdata_visits_total ?? stats?.visit_records_total ?? 0;

  return (
    <section aria-label="Ключевые показатели активности" aria-busy={loading} className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard
        label="Активные пользователи"
        value={stats?.unique_users_total ?? null}
        hint="Оценка по телефону, user ID или устройству без телефона"
        tone="indigo"
        loading={loading}
        icon={
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 19h5v-1.5a3.5 3.5 0 00-5.3-3M16 19H8m8 0v-1.5c0-1.1-.3-2.1-.8-2.9M8 19H3v-1.5a3.5 3.5 0 015.3-3M8 19v-1.5c0-1.1.3-2.1.8-2.9m0 0a5 5 0 016.4 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        }
      />
      <MetricCard
        label="Идентифицированы по телефону"
        value={stats ? identified : null}
        hint={stats ? `${percent(identified, total)} активных пользователей` : "Пользователи, связанные с номером телефона"}
        tone="emerald"
        loading={loading}
        icon={
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8">
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 3h3l1.4 4.2-2.1 1.1a12 12 0 006.4 6.4l1.1-2.1L21 14v3a3 3 0 01-3 3C9.7 20 4 14.3 4 6a3 3 0 013-3z" />
          </svg>
        }
      />
      <MetricCard
        label="Есть совпавший визит"
        value={stats ? matchedUsers : null}
        hint={stats ? `${percent(matchedUsers, identified)} пользователей с телефоном · окно ±${window} ч` : "Есть хотя бы одно событие рядом с визитом"}
        tone="amber"
        loading={loading}
        icon={
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1114 0z" />
            <circle cx="12" cy="10" r="2.5" />
          </svg>
        }
      />
      <MetricCard
        label="Без совпавшего визита"
        value={stats ? unmatchedUsers : null}
        hint={stats ? `${percent(unmatchedUsers, identified)} пользователей с телефоном` : "Для активности не найдено совпадение с визитом"}
        tone="slate"
        loading={loading}
        icon={
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4l16 16M18.4 14.4C19.4 12.7 20 11 20 10a8 8 0 00-13.7-5.6M5.6 7.1A7.9 7.9 0 004 10c0 5 8 11 8 11s1.8-1.4 3.7-3.4" />
          </svg>
        }
      />
      </div>
      {!loading && stats ? (
        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <p>
            События приложения возле визита: <strong className="font-semibold text-slate-900">{matchedEvents.toLocaleString("ru-RU")} из {appEvents.toLocaleString("ru-RU")}</strong>
            {appEvents > 0 ? ` (${percent(matchedEvents, appEvents)})` : ""}
          </p>
          <p>Визиты BigData: <strong className="font-semibold text-slate-900">{bigdataVisits.toLocaleString("ru-RU")}</strong></p>
        </div>
      ) : null}
    </section>
  );
}
