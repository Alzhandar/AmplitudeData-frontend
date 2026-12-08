"use client";

import { Fragment, useState } from "react";

import { formatNumber, formatPercent } from "../app-metrics-format";
import { EMPTY_STATS, sumStats } from "../coupons-data";
import { CouponGroup, CouponSale, CouponSaleStats } from "../types";

type CouponsTableProps = {
  groups: CouponGroup[];
  sales: CouponSale[];
  stats: Record<string, CouponSaleStats>;
  stale: boolean;
};

const TH = "sticky top-0 z-10 bg-white px-3 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-4";
const TD = "px-3 py-2.5 text-right tabular-nums text-slate-700 sm:px-4";

function StatsCells({ stats, strong = false }: { stats: CouponSaleStats; strong?: boolean }) {
  const tone = strong ? "font-semibold text-slate-900" : "";
  return (
    <>
      <td className={`${TD} ${tone}`}>{formatNumber(stats.issued)}</td>
      <td className={`${TD} ${tone}`}>{formatNumber(stats.used)}</td>
      <td className={`${TD} ${tone}`} title="Сколько из выданных за период купонов уже применено">
        {formatPercent(stats.used_from_issued, stats.issued)}
      </td>
      <td className={`${TD} ${tone}`}>{formatNumber(stats.active)}</td>
      <td className={`${TD} ${tone}`}>{formatNumber(stats.expired)}</td>
    </>
  );
}

export function CouponsTable({ groups, sales, stats, stale }: CouponsTableProps) {
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const visibleGroups = groups.filter((group) => sales.some((sale) => sale.group === group.key));
  const total = sumStats(sales.map((sale) => stats[String(sale.id)] ?? EMPTY_STATS));
  const allOpen = visibleGroups.length > 0 && visibleGroups.every((group) => open.has(group.key));

  function toggle(key: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className={`transition-opacity ${stale ? "opacity-60" : ""}`}>
      <div className="flex items-center justify-between gap-3 px-5 py-2.5 sm:px-6">
        <p className="text-sm font-medium text-slate-700">По акциям</p>
        <button
          type="button"
          onClick={() => setOpen(allOpen ? new Set() : new Set(visibleGroups.map((group) => group.key)))}
          className="text-xs font-medium text-indigo-600 hover:text-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          {allOpen ? "Свернуть все группы" : "Развернуть все группы"}
        </button>
      </div>
      <div className="max-h-[26rem] overflow-auto border-t border-slate-100" tabIndex={0} aria-label="Купоны по акциям">
        <table className="w-full min-w-[640px] text-sm">
          <caption className="sr-only">Купоны по маркетинговым акциям за выбранные даты</caption>
          <thead>
            <tr className="border-b border-slate-100">
              <th scope="col" className={`${TH} left-0 z-20 min-w-[15rem] !text-left`}>Акция</th>
              <th scope="col" className={TH} title="Купоны, выданные гостям в выбранный период">Выдано</th>
              <th scope="col" className={TH} title="Купоны, применённые в выбранный период, в том числе выданные раньше">Применено</th>
              <th scope="col" className={TH} title="Сколько из выданных за период купонов уже применено">% применено</th>
              <th scope="col" className={TH} title="Выданные за период, ещё не применены, срок действия не вышел">Активно</th>
              <th scope="col" className={TH} title="Выданные за период, не применены, срок действия вышел">Истекло</th>
            </tr>
          </thead>
          <tbody>
            {visibleGroups.map((group) => {
              const groupSales = sales.filter((sale) => sale.group === group.key);
              const subtotal = sumStats(groupSales.map((sale) => stats[String(sale.id)] ?? EMPTY_STATS));
              const expanded = open.has(group.key);
              return (
                <Fragment key={group.key}>
                  <tr className="border-b border-slate-100 bg-slate-50">
                    <th scope="rowgroup" className="sticky left-0 bg-slate-50 p-0 text-left">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => toggle(group.key)}
                        className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 sm:px-4"
                      >
                        <svg aria-hidden="true" className={`h-4 w-4 shrink-0 text-slate-400 transition ${expanded ? "rotate-90" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        {group.label}
                        <span className="text-xs font-normal text-slate-500">{groupSales.length}</span>
                      </button>
                    </th>
                    <StatsCells stats={subtotal} strong />
                  </tr>
                  {expanded
                    ? groupSales.map((sale) => {
                        const own = stats[String(sale.id)] ?? EMPTY_STATS;
                        const empty = own.issued === 0 && own.used === 0;
                        return (
                          <tr key={sale.id} className="group border-b border-slate-100 hover:bg-slate-50">
                            <th
                              scope="row"
                              className={`sticky left-0 bg-white py-2.5 pl-9 pr-3 text-left font-normal group-hover:bg-slate-50 sm:pl-10 sm:pr-4 ${empty ? "text-slate-400" : "text-slate-800"}`}
                            >
                              <span className="block min-w-[12rem] max-w-[26rem] leading-snug">{sale.name}</span>
                              <span className="text-xs text-slate-400">№ {sale.id}</span>
                            </th>
                            <StatsCells stats={own} />
                          </tr>
                        );
                      })
                    : null}
                </Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="font-semibold text-slate-900">
              <td className="sticky bottom-0 left-0 z-10 border-t border-slate-200 bg-slate-50 px-3 py-3 text-left sm:px-4">Итого</td>
              <StatsCells stats={total} strong />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
