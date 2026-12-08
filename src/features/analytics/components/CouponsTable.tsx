"use client";

import { Fragment } from "react";

import { formatNumber, formatPercent } from "../app-metrics-format";
import { EMPTY_STATS, sumStats } from "../coupons-data";
import { CouponGroup, CouponSale, CouponSaleStats } from "../types";

type CouponsTableProps = {
  groups: CouponGroup[];
  sales: CouponSale[];
  stats: Record<string, CouponSaleStats>;
  stale: boolean;
};

const TH = "px-3 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-4";
const TD = "px-3 py-2.5 text-right tabular-nums text-slate-700 sm:px-4";

function StatsCells({ stats, strong = false }: { stats: CouponSaleStats; strong?: boolean }) {
  const tone = strong ? "font-semibold text-slate-900" : "";
  return (
    <>
      <td className={`${TD} ${tone}`}>{formatNumber(stats.created)}</td>
      <td className={`${TD} ${tone}`}>{formatNumber(stats.used)}</td>
      <td className={`${TD} ${tone}`} title="Сколько из созданных за период купонов уже применено">
        {formatPercent(stats.used_from_created, stats.created)}
      </td>
      <td className={`${TD} ${tone}`}>{formatNumber(stats.active)}</td>
      <td className={`${TD} ${tone}`}>{formatNumber(stats.free)}</td>
      <td className={`${TD} ${tone}`}>{formatNumber(stats.expired)}</td>
    </>
  );
}

export function CouponsTable({ groups, sales, stats, stale }: CouponsTableProps) {
  const visibleGroups = groups.filter((group) => sales.some((sale) => sale.group === group.key));
  const total = sumStats(sales.map((sale) => stats[String(sale.id)] ?? EMPTY_STATS));

  return (
    <div className={`overflow-x-auto transition-opacity ${stale ? "opacity-60" : ""}`} tabIndex={0} aria-label="Купоны по акциям">
      <table className="w-full min-w-[760px] text-sm">
        <caption className="sr-only">Купоны по маркетинговым акциям за выбранные даты</caption>
        <thead>
          <tr className="border-b border-slate-100">
            <th scope="col" className={`${TH} sticky left-0 min-w-[15rem] bg-white !text-left`}>Акция</th>
            <th scope="col" className={TH} title="Купоны, созданные в выбранный период">Создано</th>
            <th scope="col" className={TH} title="Купоны, применённые в выбранный период, в том числе созданные раньше">Применено</th>
            <th scope="col" className={TH} title="Сколько из созданных за период купонов уже применено">% применено</th>
            <th scope="col" className={TH} title="Созданные за период, у гостя, срок не вышел, ещё не применены">У гостей</th>
            <th scope="col" className={TH} title="Созданные за период, пока без владельца (запас), срок не вышел">Свободные</th>
            <th scope="col" className={TH} title="Созданные за период, не применены, срок действия вышел">Истекли</th>
          </tr>
        </thead>
        <tbody>
          {visibleGroups.map((group) => {
            const groupSales = sales.filter((sale) => sale.group === group.key);
            const subtotal = sumStats(groupSales.map((sale) => stats[String(sale.id)] ?? EMPTY_STATS));
            return (
              <Fragment key={group.key}>
                <tr className="border-y border-slate-100 bg-slate-50">
                  <th scope="rowgroup" className="sticky left-0 bg-slate-50 px-3 py-2.5 text-left text-sm font-semibold text-slate-900 sm:px-4">
                    {group.label}
                    <span className="ml-2 text-xs font-normal text-slate-500">{groupSales.length}</span>
                  </th>
                  <StatsCells stats={subtotal} strong />
                </tr>
                {groupSales.map((sale) => {
                  const own = stats[String(sale.id)] ?? EMPTY_STATS;
                  const empty = own.created === 0 && own.used === 0;
                  return (
                    <tr key={sale.id} className="group hover:bg-slate-50">
                      <th
                        scope="row"
                        className={`sticky left-0 bg-white px-3 py-2.5 text-left font-normal group-hover:bg-slate-50 sm:px-4 ${empty ? "text-slate-400" : "text-slate-800"}`}
                      >
                        <span className="block min-w-[13rem] max-w-[26rem] leading-snug">{sale.name}</span>
                        <span className="text-[11px] text-slate-400">№ {sale.id}</span>
                      </th>
                      <StatsCells stats={own} />
                    </tr>
                  );
                })}
              </Fragment>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t border-slate-200 bg-slate-50/60 font-semibold text-slate-900">
            <td className="px-3 py-3 text-left sm:px-4">Итого</td>
            <StatsCells stats={total} strong />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
