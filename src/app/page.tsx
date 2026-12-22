"use client";

import { useEffect, useState } from "react";

import { AnalyticsOverview } from "@/features/analytics/components/AnalyticsOverview";
import { AnalyticsViewTabs } from "@/features/analytics/components/AnalyticsViewTabs";
import { CouponsSection } from "@/features/analytics/components/CouponsSection";
import { ErrorBanner } from "@/features/analytics/components/error-banner";
import { EventsSection } from "@/features/analytics/components/EventsSection";
import { FiltersBar } from "@/features/analytics/components/filters-bar";
import { GlobalFilters } from "@/features/analytics/components/GlobalFilters";
import { MetricsSection } from "@/features/analytics/components/MetricsSection";
import { ScopeBadge } from "@/features/analytics/components/ScopeBadge";
import { StatsCards } from "@/features/analytics/components/stats-cards";
import { StorePageSection } from "@/features/analytics/components/StorePageSection";
import { StoreQualitySection } from "@/features/analytics/components/StoreQualitySection";
import { StoreReviewsSection } from "@/features/analytics/components/StoreReviewsSection";
import { StoreStatsSection } from "@/features/analytics/components/StoreStatsSection";
import { VisitCohortsSection } from "@/features/analytics/components/VisitCohortsSection";
import { useAuthGuard } from "@/features/auth/use-auth-guard";
import { AppShell } from "@/features/navigation/components/app-shell";
import { usePresenceStats } from "@/features/analytics/hooks";
import { AuthLoadingScreen } from "@/features/common/components/AuthLoadingScreen";
import { DateRange, presetRange, suggestGroupBy } from "@/features/analytics/period";
import { AnalyticsCountry, AnalyticsView, AppMetricsGroupBy } from "@/features/analytics/types";
import { getTodayIsoDate } from "@/features/common/utils/date";

function SectionHeading({ id, title, description }: { id: string; title: string; description: string }) {
  return (
    <div>
      <h2 id={id} className="text-lg font-semibold tracking-tight text-slate-950">{title}</h2>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{description}</p>
    </div>
  );
}

export default function Home() {
  const { ready, authenticated, hasPageAccess, profile, allowedPages, logout } = useAuthGuard("analytics");

  const today = getTodayIsoDate();
  const [country, setCountry] = useState<AnalyticsCountry>("kz");
  const [range, setRange] = useState<DateRange>(() => presetRange("30d", today));
  const [activeView, setActiveView] = useState<AnalyticsView>("overview");
  const [commerceGroupBy, setCommerceGroupBy] = useState<AppMetricsGroupBy>(() => suggestGroupBy(presetRange("30d", today)));
  const [couponsGroupBy, setCouponsGroupBy] = useState<AppMetricsGroupBy>(() => suggestGroupBy(presetRange("30d", today)));
  const [downloadsGroupBy, setDownloadsGroupBy] = useState<AppMetricsGroupBy>(() => suggestGroupBy(presetRange("30d", today)));
  const [windowHours, setWindowHours] = useState<6 | 24>(24);
  const [urlReady, setUrlReady] = useState(false);

  const behaviorEnabled = urlReady && authenticated && hasPageAccess && activeView === "behavior";
  const { stats, loading, error, lastUpdatedAt, cached, reload } = usePresenceStats(
    range.start,
    range.end,
    windowHours,
    behaviorEnabled,
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const view = params.get("view");
    const nextCountry = params.get("country");
    const start = params.get("start");
    const end = params.get("end");

    // Restore the view from the URL once after mount; window is not available during prerender.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (view === "overview" || view === "commerce" || view === "downloads" || view === "coupons" || view === "cohorts" || view === "behavior") {
      setActiveView(view);
    }
    if (nextCountry === "kz" || nextCountry === "uz" || nextCountry === "all") {
      setCountry(nextCountry);
    }
    if (start && end && /^\d{4}-\d{2}-\d{2}$/.test(start) && /^\d{4}-\d{2}-\d{2}$/.test(end) && start <= end && end <= today) {
      const nextRange = { start, end };
      setRange(nextRange);
      setCommerceGroupBy(suggestGroupBy(nextRange));
      setCouponsGroupBy(suggestGroupBy(nextRange));
      setDownloadsGroupBy(suggestGroupBy(nextRange));
    }
    setUrlReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [today]);

  useEffect(() => {
    if (!urlReady) return;
    const params = new URLSearchParams(window.location.search);
    params.set("view", activeView);
    params.set("country", country);
    params.set("start", range.start);
    params.set("end", range.end);
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}${window.location.hash}`);
  }, [activeView, country, range.end, range.start, urlReady]);

  function handleRangeChange(next: DateRange) {
    setRange(next);
    const suggested = suggestGroupBy(next);
    setCommerceGroupBy(suggested);
    setCouponsGroupBy(suggested);
    setDownloadsGroupBy(suggested);
  }

  if (!ready || !authenticated) return <AuthLoadingScreen />;
  if (!hasPageAccess) return <AuthLoadingScreen message="У вас нет доступа к разделу аналитики." />;

  return (
    <AppShell
      title="Аналитика приложения"
      subtitle="Ключевые показатели, продажи, купоны и поведение пользователей"
      fullName={profile.full_name}
      positionName={profile.position?.name || ""}
      allowedPages={allowedPages}
      onLogout={logout}
    >
      <div className="mx-auto w-full max-w-[1600px] space-y-6">
        <GlobalFilters
          country={country}
          onCountryChange={setCountry}
          range={range}
          onRangeChange={handleRangeChange}
          today={today}
        />

        <AnalyticsViewTabs value={activeView} onChange={setActiveView} />

        {urlReady && activeView === "overview" ? (
          <AnalyticsOverview country={country} range={range} groupBy={suggestGroupBy(range)} onOpenDetails={() => setActiveView("commerce")} />
        ) : null}

        {urlReady && activeView === "commerce" ? (
          <section id="analytics-panel-commerce" role="tabpanel" aria-labelledby="analytics-tab-commerce" className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <SectionHeading
                id="commerce-analytics-title"
                title="Регистрации и продажи"
                description="Подробная динамика регистраций, покупателей, билетов и суммы заказов с билетами."
              />
              <ScopeBadge country={country} />
            </div>
            <MetricsSection
              country={country}
              range={range}
              groupBy={commerceGroupBy}
              onGroupByChange={setCommerceGroupBy}
              onApplyRange={handleRangeChange}
            />
          </section>
        ) : null}

        {urlReady && activeView === "downloads" ? (
          <section id="analytics-panel-downloads" role="tabpanel" aria-labelledby="analytics-tab-downloads" className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <SectionHeading
                id="downloads-analytics-title"
                title="Магазины приложений"
                description="App Store и Google Play: скачивания и удаления, страница приложения (показы, просмотры, установки, конверсия), оценки, сбои и отзывы. Если магазин какой-то цифры не отдаёт, написано «нет». Страна — страна магазина, из которого скачали; «Обе страны» — все страны, как в консолях магазинов."
              />
              <ScopeBadge country={country} />
            </div>
            <StoreStatsSection range={range} groupBy={downloadsGroupBy} onGroupByChange={setDownloadsGroupBy} country={country} />
            <StorePageSection range={range} groupBy={downloadsGroupBy} onGroupByChange={setDownloadsGroupBy} country={country} />
            <StoreQualitySection range={range} country={country} />
            <StoreReviewsSection range={range} />
          </section>
        ) : null}

        {urlReady && activeView === "coupons" ? (
          <section id="analytics-panel-coupons" role="tabpanel" aria-labelledby="analytics-tab-coupons" className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <SectionHeading
                id="coupons-analytics-title"
                title="Купоны"
                description="Выдача, применение и текущее состояние купонов по акциям. Даты выдачи и применения считаются отдельно."
              />
              <ScopeBadge country={country} />
            </div>
            <CouponsSection
              country={country}
              range={range}
              groupBy={couponsGroupBy}
              onGroupByChange={setCouponsGroupBy}
            />
          </section>
        ) : null}

        {urlReady && activeView === "cohorts" ? (
          <section id="analytics-panel-cohorts" role="tabpanel" aria-labelledby="analytics-tab-cohorts" className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <SectionHeading
                id="cohorts-analytics-title"
                title="Возвраты гостей"
                description="Какая часть гостей вернулась: гости с визитом — на следующий визит, гости, которые тратят бонусы, — на повторную трату, гости, которым выдали купон, — на приход в парк, гости из приложения — на повторный приход через приложение. Можно смотреть только новых гостей или всех, включая тех, кто делал это раньше. Период страницы здесь не применяется."
              />
              <ScopeBadge country={country} />
            </div>
            <VisitCohortsSection country={country} />
          </section>
        ) : null}

        {urlReady && activeView === "behavior" ? (
          <section id="analytics-panel-behavior" role="tabpanel" aria-labelledby="analytics-tab-behavior" className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <SectionHeading
                id="operational-analytics-title"
                title="Поведение и визиты"
                description="Активность приложения и совпадения с визитами BigData за выбранный период. Фильтр страны намеренно не применяется."
              />
              <ScopeBadge allCountries />
            </div>

            <FiltersBar
              windowHours={windowHours}
              onWindowHoursChange={setWindowHours}
              loading={loading}
              error={error}
              lastUpdatedAt={lastUpdatedAt}
              sourceThrough={stats?.source_through}
              expectedThrough={range.end}
              cached={cached}
              onRefresh={reload}
            />

            {error ? <ErrorBanner message={error} /> : null}
            <StatsCards stats={stats} loading={loading} />
            <EventsSection range={range} enabled={behaviorEnabled} />
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}
