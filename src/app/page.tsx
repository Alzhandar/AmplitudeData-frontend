"use client";

import { type ReactNode, useCallback, useRef, useState } from "react";

import { ErrorBanner } from "@/features/analytics/components/error-banner";
import { FiltersBar } from "@/features/analytics/components/filters-bar";
import { GlobalFilters } from "@/features/analytics/components/GlobalFilters";
import { MetricsSection } from "@/features/analytics/components/MetricsSection";
import { StatsCards } from "@/features/analytics/components/stats-cards";
import { ActivityTable } from "@/features/analytics/components/activity-table";
import { UserHistoryPanel } from "@/features/analytics/components/user-history-panel";
import { useAuthGuard } from "@/features/auth/use-auth-guard";
import { AppShell } from "@/features/navigation/components/app-shell";
import { useAnalyticsDashboard } from "@/features/analytics/hooks";
import { AuthLoadingScreen } from "@/features/common/components/AuthLoadingScreen";
import { DateRange, presetRange, suggestGroupBy } from "@/features/analytics/period";
import { AnalyticsCountry, AppMetricsGroupBy, DailyActivityItem } from "@/features/analytics/types";
import { analyticsApi } from "@/features/analytics/api";
import { getTodayIsoDate } from "@/features/common/utils/date";
import { getNetworkErrorMessage } from "@/features/common/api-error";

const PAGE_SIZE = 10;

function getDaysAgoIsoDate(days: number): string {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function SectionHeading({ id, eyebrow, title, description, icon }: { id: string; eyebrow: string; title: string; description: string; icon: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
        {icon}
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">{eyebrow}</p>
        <h2 id={id} className="mt-1 text-xl font-semibold tracking-tight text-slate-950">{title}</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{description}</p>
      </div>
    </div>
  );
}

export default function Home() {
  const { ready, authenticated, hasPageAccess, profile, allowedPages, logout } = useAuthGuard("analytics");

  // One country, period and chart step drive every block on the page.
  const [country, setCountry] = useState<AnalyticsCountry>("kz");
  const [range, setRange] = useState<DateRange>(() => presetRange("30d", getTodayIsoDate()));
  const [groupBy, setGroupBy] = useState<AppMetricsGroupBy>(() => suggestGroupBy(presetRange("30d", getTodayIsoDate())));
  const [windowHours, setWindowHours] = useState<6 | 24>(24);

  const { activity, stats, loading, error, lastUpdatedAt, reload } = useAnalyticsDashboard(
    range.start,
    range.end,
    windowHours,
    authenticated,
  );

  // Activity table pagination & selection
  const [currentPage, setCurrentPage] = useState(1);

  function handleRangeChange(next: DateRange) {
    setRange(next);
    setGroupBy(suggestGroupBy(next));
    setCurrentPage(1);
  }
  const [selectedRow, setSelectedRow] = useState<DailyActivityItem | null>(null);
  const [historyRows, setHistoryRows] = useState<DailyActivityItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const historyRequestRef = useRef<AbortController | null>(null);

  function buildRowKey(row: DailyActivityItem): string {
    return `${row.user_id || ""}-${row.device_id || ""}-${row.phone_number || ""}`;
  }

  async function loadHistory(row: DailyActivityItem) {
    historyRequestRef.current?.abort();
    const controller = new AbortController();
    historyRequestRef.current = controller;

    if (!row.phone_number) {
      setHistoryRows([]);
      setHistoryError("Для этого пользователя не указан номер телефона.");
      setHistoryLoading(false);
      return;
    }

    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const rows = await analyticsApi.visitSearchByPhones({
        start_date: getDaysAgoIsoDate(6),
        end_date: getTodayIsoDate(),
        phones: [row.phone_number],
      }, controller.signal);
      if (!controller.signal.aborted) setHistoryRows(rows);
    } catch (err) {
      if (!controller.signal.aborted) {
        setHistoryError(err instanceof Error ? err.message : getNetworkErrorMessage(err));
      }
    } finally {
      if (!controller.signal.aborted) setHistoryLoading(false);
    }
  }

  function handleSelectRow(row: DailyActivityItem) {
    setSelectedRow(row);
    setHistoryRows([]);
    setHistoryError(null);
    void loadHistory(row);
  }

  async function handleLoadHistory() {
    if (selectedRow) await loadHistory(selectedRow);
  }

  const handleCloseHistory = useCallback(() => {
    historyRequestRef.current?.abort();
    historyRequestRef.current = null;
    setSelectedRow(null);
    setHistoryRows([]);
    setHistoryError(null);
    setHistoryLoading(false);
  }, []);

  if (!ready || !authenticated) return <AuthLoadingScreen />;
  if (!hasPageAccess) return <AuthLoadingScreen message="У вас нет доступа к разделу аналитики." />;

  return (
    <AppShell
      title="Метрики мобильного приложения"
      subtitle="Регистрации, продажи, активность и подтверждённые визиты"
      fullName={profile.full_name}
      positionName={profile.position?.name || ""}
      allowedPages={allowedPages}
      onLogout={logout}
    >
      <div className="mx-auto w-full max-w-[1600px] space-y-8">
        <GlobalFilters
          country={country}
          onCountryChange={setCountry}
          range={range}
          onRangeChange={handleRangeChange}
          today={getTodayIsoDate()}
        />

        <section aria-labelledby="product-analytics-title" className="space-y-5">
          <SectionHeading
            id="product-analytics-title"
            eyebrow="Avatariya app"
            title="Регистрации и продажи билетов"
            description="Страна, период и шаг выбираются сверху и действуют на всю страницу. На графике можно приблизить любой отрезок и сделать его периодом страницы."
            icon={
              <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8">
                <path d="M4 16l5-5 4 4 7-8" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M15 7h5v5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            }
          />
          <MetricsSection country={country} range={range} groupBy={groupBy} onGroupByChange={setGroupBy} onApplyRange={handleRangeChange} />
        </section>

        <section aria-labelledby="operational-analytics-title" className="space-y-5">
          <SectionHeading
            id="operational-analytics-title"
            eyebrow="Оперативная аналитика"
            title="Активность и подтверждённые визиты"
            description="Сводные показатели за выбранный период по всем странам вместе: выбор страны на них пока не влияет. Детализация ниже показывает последний день периода — это отмечено прямо в таблице."
            icon={
              <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8">
                <path d="M4 19V9m5 10V5m5 14v-7m5 7V3" strokeLinecap="round" />
              </svg>
            }
          />

          <FiltersBar
            windowHours={windowHours}
            onWindowHoursChange={setWindowHours}
            loading={loading}
            error={error}
            lastUpdatedAt={lastUpdatedAt}
            onRefresh={reload}
          />

          {error ? <ErrorBanner message={error} /> : null}

          <StatsCards stats={stats} loading={loading} />
        </section>

        <section aria-labelledby="activity-details-title" className="space-y-5">
          <SectionHeading
            id="activity-details-title"
            eyebrow="Детализация"
            title="Пользователи и устройства"
            description="Найдите конкретного пользователя, проверьте устройство и откройте историю активности за последние семь дней."
            icon={
              <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8">
                <circle cx="11" cy="11" r="6" />
                <path d="M20 20l-4.3-4.3" strokeLinecap="round" />
              </svg>
            }
          />
          <ActivityTable
            rows={activity}
            loading={loading}
            currentPage={currentPage}
            pageSize={PAGE_SIZE}
            activityDate={range.end}
            rangeStart={range.start}
            rangeEnd={range.end}
            onPageChange={setCurrentPage}
            onSelectRow={handleSelectRow}
            selectedRowKey={selectedRow ? buildRowKey(selectedRow) : null}
          />
        </section>
      </div>

      <UserHistoryPanel
        selectedRow={selectedRow}
        historyRows={historyRows}
        loading={historyLoading}
        error={historyError}
        onClose={handleCloseHistory}
        onLoadHistory={() => void handleLoadHistory()}
      />
    </AppShell>
  );
}
