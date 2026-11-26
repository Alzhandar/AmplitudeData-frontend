"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { PortalPage } from "@/features/auth/permissions";

type AppShellProps = {
  title: string;
  subtitle: string;
  fullName: string;
  positionName: string;
  allowedPages: PortalPage[];
  onLogout: () => Promise<void>;
  children: React.ReactNode;
};

type NavItem = {
  page: PortalPage;
  href: string;
  label: string;
  shortLabel: string;
  icon: (active: boolean) => React.ReactNode;
};

function iconClass(active: boolean): string {
  return active ? "text-indigo-600" : "text-slate-400 group-hover:text-slate-600";
}

const NAV_GROUPS: { id: string; label?: string; items: NavItem[] }[] = [
  {
    id: "analytics",
    label: "Аналитика",
    items: [
      {
        page: "analytics",
        href: "/",
        label: "Аналитика",
        shortLabel: "Аналитика",
        icon: (active) => (
          <Image
            src="/icon-analytics.svg"
            alt=""
            width={20}
            height={20}
            className={`h-5 w-5 object-contain transition-all ${active ? "" : "grayscale opacity-50 group-hover:opacity-75 group-hover:grayscale-0"}`}
          />
        ),
      },
      {
        page: "guest-profile",
        href: "/guest-profile",
        label: "Профиль гостя",
        shortLabel: "Гости",
        icon: (active) => (
          <svg className={`h-4 w-4 ${iconClass(active)}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="8" r="3" />
            <path d="M5 19c0-3.5 3.2-5 7-5s7 1.5 7 5" strokeLinecap="round" />
          </svg>
        ),
      },
      {
        page: "employee-discount-check",
        href: "/employee-discount-check",
        label: "Проверка скидки сотрудника",
        shortLabel: "Скидка",
        icon: (active) => (
          <svg className={`h-4 w-4 ${iconClass(active)}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="7.5" cy="7.5" r="2" />
            <circle cx="16.5" cy="16.5" r="2" />
            <path d="M6 18L18 6" strokeLinecap="round" />
          </svg>
        ),
      },
    ],
  },
  {
    id: "tools",
    label: "Инструменты",
    items: [
      {
        page: "bonus-transactions",
        href: "/bonus-transactions",
        label: "Начисление бонусов",
        shortLabel: "Бонусы",
        icon: (active) => (
          <Image
            src="/icon-cashback.svg"
            alt=""
            width={20}
            height={20}
            className={`h-5 w-5 object-contain transition-all ${active ? "" : "grayscale opacity-50 group-hover:opacity-75 group-hover:grayscale-0"}`}
          />
        ),
      },
      {
        page: "coupon-dispatch",
        href: "/coupon-dispatch",
        label: "Отправка купонов",
        shortLabel: "Купоны",
        icon: (active) => (
          <Image
            src="/icon-coupon.svg"
            alt=""
            width={20}
            height={20}
            className={`h-5 w-5 object-contain transition-all ${active ? "" : "grayscale opacity-50 group-hover:opacity-75 group-hover:grayscale-0"}`}
          />
        ),
      },
      {
        page: "push-dispatch",
        href: "/push-dispatch",
        label: "Отправка пушей",
        shortLabel: "Пуши",
        icon: (active) => (
          <Image
            src="/icon-notification.svg"
            alt=""
            width={20}
            height={20}
            className={`h-5 w-5 object-contain transition-all ${active ? "" : "grayscale opacity-50 group-hover:opacity-75 group-hover:grayscale-0"}`}
          />
        ),
      },
    ],
  },
  {
    id: "management",
    label: "Управление",
    items: [
      {
        page: "blacklist",
        href: "/blacklist",
        label: "Черный список",
        shortLabel: "Блок-лист",
        icon: (active) => (
          <svg className={`h-4 w-4 ${iconClass(active)}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="12" r="8" />
            <path d="M8.5 15.5l7-7" strokeLinecap="round" />
          </svg>
        ),
      },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function AppShell({ title, subtitle, fullName, positionName, allowedPages, onLogout, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => allowedPages.includes(item.page)),
  })).filter((group) => group.items.length > 0);

  // Keep the mobile bar scannable; secondary destinations live under “Ещё”.
  const visibleNavItems = ALL_NAV_ITEMS.filter((item) => allowedPages.includes(item.page));
  const hasMobileOverflow = visibleNavItems.length > 5;
  const primaryMobileItems = hasMobileOverflow ? visibleNavItems.slice(0, 4) : visibleNavItems;
  const secondaryMobileItems = hasMobileOverflow ? visibleNavItems.slice(4) : [];
  const secondaryActive = secondaryMobileItems.some((item) => item.href === "/" ? pathname === "/" : pathname.startsWith(item.href));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="fixed left-4 top-3 z-[100] -translate-y-20 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition focus:translate-y-0"
      >
        Перейти к содержимому
      </a>
      <div className="flex min-h-screen w-full">
        {/* ── Desktop Sidebar ─────────────────────────────────────────── */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
          <div className="flex h-16 items-center border-b border-slate-100 px-5">
            <Image src="/logo-avametric.svg" alt="Avametric" width={154} height={32} priority />
          </div>

          <nav aria-label="Основная навигация" className="flex-1 overflow-y-auto px-3 py-4">
            {visibleGroups.map((group, gi) => (
              // Use group.id (stable) not gi (array index) to avoid React reconciliation bugs
              <div key={group.id} className={gi > 0 ? "mt-3 border-t border-slate-100 pt-3" : ""}>
                {group.label && (
                  <p className="mb-1.5 mt-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                    {group.label}
                  </p>
                )}
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = item.href === "/" ? pathname === item.href : pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`group flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                          active
                            ? "bg-indigo-50 font-medium text-indigo-700"
                            : "font-normal text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                      >
                        {item.icon(active)}
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="border-t border-slate-100 px-4 py-3">
            <p className="truncate text-sm font-medium text-slate-800">{fullName || "Сотрудник"}</p>
            <p className="truncate text-xs text-slate-400">{positionName || "Должность не указана"}</p>
            <button
              type="button"
              onClick={onLogout}
              className="mt-2 w-full rounded-md border border-slate-200 bg-white py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              Выйти
            </button>
          </div>
        </aside>

        {/* ── Main content ─────────────────────────────────────────────── */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile top bar */}
          <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
            <Image src="/logo-avametric.svg" alt="Avametric" width={132} height={28} priority />
            <div className="flex items-center gap-2">
              <p className="max-w-[140px] truncate text-sm font-medium text-slate-700">{fullName || "Сотрудник"}</p>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Выйти"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17 16l4-4m0 0l-4-4m4 4H7" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </div>
          </header>

          {/* Desktop page header */}
          <header className="hidden border-b border-slate-200 bg-white px-6 py-4 lg:block lg:px-8">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
                {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
              </div>
            </div>
          </header>

          {/* Mobile page title */}
          <div className="border-b border-slate-100 bg-white px-4 py-3 lg:hidden">
            <h1 className="text-base font-semibold text-slate-900">{title}</h1>
          </div>

          <main id="main-content" tabIndex={-1} className="flex-1 px-4 pb-24 pt-4 outline-none sm:px-6 sm:pt-6 lg:pb-10 lg:px-8">{children}</main>
        </div>
      </div>

      {mobileMenuOpen ? (
        <>
          <button
            type="button"
            aria-label="Закрыть дополнительное меню"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-40 bg-slate-950/30 lg:hidden"
          />
          <div className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] left-3 right-3 z-[60] overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl lg:hidden">
            <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">Другие разделы</p>
            <div className="grid gap-1">
              {secondaryMobileItems.map((item) => {
                const active = item.href === "/" ? pathname === item.href : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${
                      active ? "bg-indigo-50 text-indigo-700" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50">{item.icon(active)}</span>
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </>
      ) : null}

      {/* ── Mobile bottom navigation bar ─────────────────────────────── */}
      <nav
        aria-label="Навигация"
        className="fixed bottom-0 left-0 right-0 z-50 flex border-t border-slate-200 bg-white pb-safe lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {primaryMobileItems.map((item) => {
          const active = item.href === "/" ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium transition-colors ${
                active ? "text-indigo-600" : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <span className={`flex h-6 w-6 items-center justify-center rounded-md transition-colors ${active ? "bg-indigo-50" : ""}`}>
                {item.icon(active)}
              </span>
              <span className="leading-tight">{item.shortLabel}</span>
            </Link>
          );
        })}
        {hasMobileOverflow ? (
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-label="Открыть другие разделы"
            onClick={() => setMobileMenuOpen((value) => !value)}
            className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium transition-colors ${
              secondaryActive || mobileMenuOpen ? "text-indigo-600" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <span className={`flex h-6 w-6 items-center justify-center rounded-md transition-colors ${secondaryActive || mobileMenuOpen ? "bg-indigo-50" : ""}`}>
              <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="5" cy="12" r="1.7" />
                <circle cx="12" cy="12" r="1.7" />
                <circle cx="19" cy="12" r="1.7" />
              </svg>
            </span>
            <span className="leading-tight">Ещё</span>
          </button>
        ) : null}
      </nav>
    </div>
  );
}
