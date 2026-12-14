"use client";

import { CSSProperties, useMemo, useState } from "react";

import { Skeleton } from "@/features/common/components/ui/Skeleton";
import { currencyLabel, downloadCsv, formatMonthTitle, formatNumber, formatPercent, formatShortDateTime } from "../app-metrics-format";
import { useVisitCohorts } from "../hooks";
import { AnalyticsCountry, AppMetricsVisitCohorts, VisitCohort, VisitCohortSegment, VisitCohortSpend } from "../types";
import { ErrorBanner } from "./error-banner";
import { Segmented } from "./Segmented";

type Mode = "cumulative" | "intervals";

const MODES: { value: Mode; label: string; title: string }[] = [
  { value: "cumulative", label: "Нарастающим итогом", title: "Какая часть когорты уже вернулась к сроку" },
  { value: "intervals", label: "По интервалам", title: "Когда именно гости вернулись в первый раз" },
];

type Kind = "visits" | "bonus" | "coupon" | "app";
type Audience = "new" | "all";

const KINDS: { value: Kind; label: string; title: string }[] = [
  { value: "visits", label: "Визиты", title: "Гости с визитом в парк и их следующий визит" },
  { value: "bonus", label: "Тратят бонусы", title: "Гости, которые списывают бонусы в день визита, и их повторная трата" },
  { value: "coupon", label: "Купоны", title: "Гости, которым выдали купон, и их приход в парк в следующие дни" },
  { value: "app", label: "Через приложение", title: "Гости, которые пришли в парк через мобильное приложение, и повторный приход через приложение" },
];

const AUDIENCES: { value: Audience; label: string; title: string }[] = [
  { value: "new", label: "Только новые", title: "Только гости, у которых это случилось впервые за всё время: кто делал это до 2026 года, в когорты не входит" },
  { value: "all", label: "Все гости", title: "Все гости, и новые, и те, кто делал это раньше: каждый считается по первому разу в 2026 году" },
];

/** The cohort the backend builds for a kind of guests and an audience. */
const SEGMENT_OF: Record<Kind, Record<Audience, VisitCohortSegment>> = {
  visits: { new: "new", all: "all_guests" },
  bonus: { new: "bonus", all: "bonus_all" },
  coupon: { new: "coupon", all: "coupon_all" },
  app: { new: "app", all: "app_all" },
};

/** What counts as the return of a guest who was issued a coupon: a day in the park, or the use of a coupon. */
type CouponReturn = "visit" | "used";

const COUPON_RETURNS: { value: CouponReturn; label: string; title: string }[] = [
  { value: "visit", label: "Пришли в парк", title: "Гость получил купон и потом пришёл в парк, применил он купон или нет" },
  { value: "used", label: "Применили купон", title: "Гость получил купон и потом применил купон" },
];

const COUPON_SEGMENT_OF: Record<CouponReturn, Record<Audience, VisitCohortSegment>> = {
  visit: { new: "coupon", all: "coupon_all" },
  used: { new: "coupon_used", all: "coupon_used_all" },
};

const COUNTRY_TITLES: Record<AnalyticsCountry, string> = { kz: "Казахстан", uz: "Узбекистан", all: "Обе страны" };

/** Wording that differs between the cohorts; the table itself is the same. */
type Copy = {
  heading: string;
  subtitle: string;
  guestsTitle: string;
  empty: string;
  caption: string;
  withinTitle: (days: number) => string;
  intervalTitle: (label: string) => string;
  notReturnedTitle: string;
  /** What the "within N days" columns are counted from. */
  anchor: string;
  note: string;
  fileName: string;
};

/** The rules of counting, the same whether a cohort holds only new guests or everyone. */
const VISITS_RULES =
  "Визит — день, в который у гостя есть запись о визите в парк по оплаченному заказу (заказы без такой записи не считаются); второй визит — следующий такой день, а не второй заказ в тот же день. Страна когорты — по парку первого визита, " +
  "а вернуться гость мог в любой парк.";

const BONUS_RULES =
  "Трата — день, в который у гостя списаны бонусы (сумма списаний за день больше нуля, возврат покупки её отменяет, а перевод бонусов другому гостю тратой не считается) и он был в парке: есть визит по оплаченному заказу или оплаченный заказ этого гостя с кассы парка (розница, ПО парка, касса самообслуживания). " +
  "Заказы из приложения, с сайта и из ресторана присутствие в парке не подтверждают. Один день — одна трата, сколько бы в нём ни было заказов и списаний. " +
  "Возврат — следующий такой день с тратой бонусов; визит, на котором гость заплатил только деньгами, возвратом не считается. Страна когорты — по парку первой траты, а вернуться гость мог в любой парк.";

const COUPON_RULES =
  "Считаются купоны тех же акций, что на вкладке «Купоны», а день выдачи — тот же, что в колонке «Выдано»: дата выигрыша приза, а если приза нет, то дата отправки гостю из загрузки или массового присвоения, иначе дата создания купона. " +
  "Гость — владелец купона, а если владельца нет, то гость приза или заказа, по которому купон применён. Быть в парке в день выдачи не нужно: многие купоны выдаются в приложении. " +
  "Возврат — первый день после выдачи, в который гость был в парке: есть визит по оплаченному заказу или оплаченный заказ этого гостя с кассы парка (розница, ПО парка, касса самообслуживания). " +
  "Применил ли гость купон, значения не имеет. Заказы из приложения, с сайта и из ресторана присутствие в парке не подтверждают. Один день — один приход. " +
  "Страна когорты — по стране купона, как на вкладке «Купоны» (парк Ташкента, где купон применён, а пока он не применён — узбекская акция); прийти гость мог в любой парк.";

const COUPON_USED_RULES =
  "Считаются купоны тех же акций, что на вкладке «Купоны», а день выдачи — тот же, что в колонке «Выдано»: дата выигрыша приза, а если приза нет, то дата отправки гостю из загрузки или массового присвоения, иначе дата создания купона. " +
  "Гость — владелец купона, а если владельца нет, то гость приза или заказа, по которому купон применён. Быть в парке в день выдачи не нужно: многие купоны выдаются в приложении. " +
  "Возврат — первый день, начиная с дня выдачи, в который гость применил купон этих акций, не обязательно тот же, что ему выдали: применение в день выдачи считается, раньше выдачи — нет. " +
  "Днём применения считается дата применения купона, а если её нет, то дата заказа, по которому он применён; купон без даты и без заказа, как и купон из заказа-возврата, применением не считается. " +
  "Применил купон тот гость, на которого оформлен заказ, а если заказа нет, то его владелец. Быть в парке в этот день не обязательно: применение купона и есть возврат. Один день — одно применение. " +
  "Страна когорты — по стране купона, как на вкладке «Купоны» (парк Ташкента, где купон применён, а пока он не применён, акции Узбекистана — Узбекистан, остальное — Казахстан); применить купон гость мог в любом парке.";

const APP_RULES =
  "Приход через приложение проверяется дважды: у гостя стоит отметка о мобильном приложении, и в этот же день ему начислены бонусы (сумма начислений за день больше нуля, возврат покупки её отменяет). " +
  "Гость должен быть в парке в этот день: есть визит по оплаченному заказу или оплаченный заказ этого гостя с кассы парка (розница, ПО парка, касса самообслуживания). " +
  "Билет, купленный в приложении или на сайте, и заказ из ресторана присутствие в парке не подтверждают. Один день — один приход, сколько бы в нём ни было заказов и начислений. " +
  "Возврат — следующий такой день; визит, на котором гостю не начислили бонусы, возвратом не считается. Страна когорты — по парку первого дня, а вернуться гость мог в любой парк.";

const COPY: Record<VisitCohortSegment, Copy> = {
  new: {
    heading: "Возврат новых гостей на второй визит",
    subtitle: "когорты с января 2026 по месяцу первого визита",
    guestsTitle: "Гости, чей первый визит пришёлся на этот месяц",
    empty: "Новых гостей в этой стране с января 2026 нет.",
    caption: "Возврат новых гостей на второй визит по месяцу первого визита",
    withinTitle: (days) => `Вернулись в течение ${days} дней после первого визита`,
    intervalTitle: (label) => `Вернулись в первый раз через ${label}`,
    notReturnedTitle: "Пока не пришли второй раз",
    anchor: "первого визита",
    note:
      "Когорта — гости, у которых первый визит в парк пришёлся на этот месяц; гости определяются по номеру телефона. Кто бывал в парках раньше 2026 года, в когорты не входит. " +
      VISITS_RULES,
    fileName: "visit-cohorts",
  },
  all_guests: {
    heading: "Возврат всех гостей на следующий визит",
    subtitle: "когорты с января 2026 по месяцу первого визита в 2026 году",
    guestsTitle: "Гости, чей первый визит в 2026 году пришёлся на этот месяц",
    empty: "Гостей с визитом с января 2026 в этой стране нет.",
    caption: "Возврат всех гостей на следующий визит по месяцу первого визита в 2026 году",
    withinTitle: (days) => `Вернулись в течение ${days} дней после первого визита`,
    intervalTitle: (label) => `Вернулись в первый раз через ${label}`,
    notReturnedTitle: "Пока не пришли второй раз",
    anchor: "первого визита",
    note:
      "Когорта — все гости, у которых первый визит в парк с 1 января 2026 пришёлся на этот месяц: и новые, и те, кто бывал в парках раньше; гости определяются по номеру телефона. " +
      "Гость, бывавший до 2026 года, попадает в месяц своего первого визита в 2026 году, а визиты до 2026 года не считаются ни первым, ни вторым. Гость остаётся в месяце первого визита, даже если потом пропустил несколько месяцев; " +
      "его следующий приход попадает в колонку по числу дней между двумя визитами, а не по месяцу. " +
      VISITS_RULES,
    fileName: "all-guests-cohorts",
  },
  bonus: {
    heading: "Возврат гостей, которые тратят бонусы, на повторную трату",
    subtitle: "когорты с января 2026 по месяцу первой траты бонусов",
    guestsTitle: "Гости, которые впервые потратили бонусы в этом месяце",
    empty: "Гостей, потративших бонусы с января 2026, в этой стране нет.",
    caption: "Повторная трата бонусов по месяцу первой траты",
    withinTitle: (days) => `Снова потратили бонусы в течение ${days} дней после первой траты`,
    intervalTitle: (label) => `Снова потратили бонусы через ${label}`,
    notReturnedTitle: "Пока не тратили бонусы второй раз",
    anchor: "первой траты",
    note:
      "Когорта — гости, у которых первая трата бонусов за всё время пришлась на этот месяц; гости определяются по номеру телефона. Кто тратил бонусы раньше 2026 года, в когорты не входит. " +
      BONUS_RULES,
    fileName: "bonus-cohorts",
  },
  bonus_all: {
    heading: "Возврат всех гостей, которые тратят бонусы, на повторную трату",
    subtitle: "когорты с января 2026 по месяцу первой траты бонусов в 2026 году",
    guestsTitle: "Гости, у которых первая трата бонусов в 2026 году пришлась на этот месяц",
    empty: "Гостей, потративших бонусы с января 2026, в этой стране нет.",
    caption: "Повторная трата бонусов всеми гостями по месяцу первой траты в 2026 году",
    withinTitle: (days) => `Снова потратили бонусы в течение ${days} дней после первой траты`,
    intervalTitle: (label) => `Снова потратили бонусы через ${label}`,
    notReturnedTitle: "Пока не тратили бонусы второй раз",
    anchor: "первой траты",
    note:
      "Когорта — все гости, у которых первая трата бонусов с 1 января 2026 пришлась на этот месяц: и те, кто тратил бонусы впервые, и те, кто тратил их раньше; гости определяются по номеру телефона. " +
      "Гость, тративший бонусы до 2026 года, попадает в месяц своей первой траты в 2026 году, а траты до 2026 года не считаются ни первой, ни повторной. Гость остаётся в месяце первой траты, даже если потом пропустил несколько месяцев; " +
      "его повторная трата попадает в колонку по числу дней между двумя тратами, а не по месяцу. " +
      BONUS_RULES,
    fileName: "bonus-cohorts-all",
  },
  coupon: {
    heading: "Возврат гостей, которым выдали купон, в парк",
    subtitle: "когорты с января 2026 по месяцу первой выдачи купона",
    guestsTitle: "Гости, которым впервые выдали купон в этом месяце",
    empty: "Гостей, которым выдали купон с января 2026, в этой стране нет.",
    caption: "Приход в парк после выдачи купона по месяцу первой выдачи",
    withinTitle: (days) => `Пришли в парк в течение ${days} дней после выдачи купона`,
    intervalTitle: (label) => `Пришли в парк в первый раз через ${label} после выдачи`,
    notReturnedTitle: "Пока не пришли в парк после выдачи",
    anchor: "выдачи купона",
    note:
      "Когорта — гости, которым впервые за всё время выдали купон в этом месяце; гости определяются по номеру телефона. Кому выдавали такие купоны раньше 2026 года, в когорты не входит. " +
      COUPON_RULES,
    fileName: "coupon-cohorts",
  },
  coupon_all: {
    heading: "Возврат всех гостей, которым выдали купон, в парк",
    subtitle: "когорты с января 2026 по месяцу первой выдачи купона в 2026 году",
    guestsTitle: "Гости, у которых первая выдача купона в 2026 году пришлась на этот месяц",
    empty: "Гостей, которым выдали купон с января 2026, в этой стране нет.",
    caption: "Приход в парк после выдачи купона всем гостям по месяцу первой выдачи в 2026 году",
    withinTitle: (days) => `Пришли в парк в течение ${days} дней после выдачи купона`,
    intervalTitle: (label) => `Пришли в парк в первый раз через ${label} после выдачи`,
    notReturnedTitle: "Пока не пришли в парк после выдачи",
    anchor: "выдачи купона",
    note:
      "Когорта — все гости, которым с 1 января 2026 выдали купон, по месяцу первой выдачи в 2026 году: и те, кому купон выдали впервые, и те, кому выдавали раньше; гости определяются по номеру телефона. " +
      "Выдачи до 2026 года не считаются: гость попадает в месяц первой выдачи в 2026 году, и приход в парк считается после неё. Гость остаётся в месяце первой выдачи, даже если пришёл через несколько месяцев; " +
      "приход попадает в колонку по числу дней между выдачей и приходом, а не по месяцу. " +
      COUPON_RULES,
    fileName: "coupon-cohorts-all",
  },
  coupon_used: {
    heading: "Применение купона гостями, которым его выдали",
    subtitle: "когорты с января 2026 по месяцу первой выдачи купона",
    guestsTitle: "Гости, которым впервые выдали купон в этом месяце",
    empty: "Гостей, которым выдали купон с января 2026, в этой стране нет.",
    caption: "Применение купона после выдачи по месяцу первой выдачи",
    withinTitle: (days) => `Применили купон в течение ${days} дней после выдачи`,
    intervalTitle: (label) => `Применили купон в первый раз через ${label} после выдачи`,
    notReturnedTitle: "Пока не применили купон",
    anchor: "выдачи купона",
    note:
      "Когорта — гости, которым впервые за всё время выдали купон в этом месяце, как в таблице «Пришли в парк»; гости определяются по номеру телефона. Кому выдавали такие купоны раньше 2026 года, в когорты не входит. " +
      COUPON_USED_RULES,
    fileName: "coupon-used-cohorts",
  },
  coupon_used_all: {
    heading: "Применение купона всеми гостями, которым его выдали",
    subtitle: "когорты с января 2026 по месяцу первой выдачи купона в 2026 году",
    guestsTitle: "Гости, у которых первая выдача купона в 2026 году пришлась на этот месяц",
    empty: "Гостей, которым выдали купон с января 2026, в этой стране нет.",
    caption: "Применение купона всеми гостями после выдачи по месяцу первой выдачи в 2026 году",
    withinTitle: (days) => `Применили купон в течение ${days} дней после выдачи`,
    intervalTitle: (label) => `Применили купон в первый раз через ${label} после выдачи`,
    notReturnedTitle: "Пока не применили купон",
    anchor: "выдачи купона",
    note:
      "Когорта — все гости, которым с 1 января 2026 выдали купон, по месяцу первой выдачи в 2026 году: и те, кому купон выдали впервые, и те, кому выдавали раньше; гости определяются по номеру телефона. " +
      "Выдачи до 2026 года не считаются: гость попадает в месяц первой выдачи в 2026 году, и применение купона считается начиная с этой выдачи. Гость остаётся в месяце первой выдачи, даже если применил купон через несколько месяцев; " +
      "применение попадает в колонку по числу дней между выдачей и применением, а не по месяцу. " +
      COUPON_USED_RULES,
    fileName: "coupon-used-cohorts-all",
  },
  app: {
    heading: "Возврат гостей, которые приходят через приложение, на повторный приход через приложение",
    subtitle: "когорты с января 2026 по месяцу первого прихода через приложение",
    guestsTitle: "Гости, которые впервые пришли через приложение в этом месяце",
    empty: "Гостей, пришедших через приложение с января 2026, в этой стране нет.",
    caption: "Повторный приход через приложение по месяцу первого прихода",
    withinTitle: (days) => `Снова пришли через приложение в течение ${days} дней после первого раза`,
    intervalTitle: (label) => `Снова пришли через приложение через ${label}`,
    notReturnedTitle: "Пока не приходили через приложение второй раз",
    anchor: "первого прихода",
    note:
      "Когорта — гости, у которых первый приход через приложение за всё время пришёлся на этот месяц; гости определяются по номеру телефона. Кто приходил через приложение раньше 2026 года, в когорты не входит. " +
      APP_RULES,
    fileName: "app-cohorts",
  },
  app_all: {
    heading: "Возврат всех гостей, которые приходят через приложение, на повторный приход через приложение",
    subtitle: "когорты с января 2026 по месяцу первого прихода через приложение в 2026 году",
    guestsTitle: "Гости, у которых первый приход через приложение в 2026 году пришёлся на этот месяц",
    empty: "Гостей, пришедших через приложение с января 2026, в этой стране нет.",
    caption: "Повторный приход через приложение всех гостей по месяцу первого прихода в 2026 году",
    withinTitle: (days) => `Снова пришли через приложение в течение ${days} дней после первого раза`,
    intervalTitle: (label) => `Снова пришли через приложение через ${label}`,
    notReturnedTitle: "Пока не приходили через приложение второй раз",
    anchor: "первого прихода",
    note:
      "Когорта — все гости, у которых первый приход через приложение с 1 января 2026 пришёлся на этот месяц: и те, кто пришёл так впервые, и те, кто приходил раньше; гости определяются по номеру телефона. " +
      "Приходы через приложение до 2026 года не считаются ни первым, ни повторным. Гость остаётся в месяце первого прихода, даже если потом пропустил несколько месяцев; " +
      "его повторный приход попадает в колонку по числу дней между двумя приходами, а не по месяцу. " +
      APP_RULES,
    fileName: "app-cohorts-all",
  },
};

const TH = "sticky top-0 z-10 bg-white px-3 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-4";
const TD = "px-3 py-2 text-right tabular-nums text-slate-700 sm:px-4";
const BUTTON =
  "inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500";

type Column = {
  key: string;
  label: string;
  title: string;
  /** Guests of the cohort in this column; `null` when the cohort has not had enough time yet. */
  count: (cohort: VisitCohort) => number | null;
  /** What these guests spent; `null` when the cell is empty, the backend does not send it or the column has none. */
  spend: (cohort: VisitCohort) => VisitCohortSpend | null;
  /** The share is shaded; the "not returned yet" column is only a remainder and stays plain. */
  shaded: boolean;
};

function columnsFor(mode: Mode, data: AppMetricsVisitCohorts, copy: Copy): Column[] {
  if (mode === "cumulative") {
    return data.cumulative_days.map((days) => ({
      key: `d${days}`,
      label: `≤${days} дн.`,
      title: copy.withinTitle(days),
      count: (cohort) => cohort.cumulative[String(days)] ?? null,
      spend: (cohort) => cohort.spend?.cumulative[String(days)] ?? null,
      shaded: true,
    }));
  }
  return [
    ...data.buckets.map((bucket) => ({
      key: bucket.key,
      label: bucket.label,
      title: copy.intervalTitle(bucket.label),
      count: (cohort: VisitCohort) => cohort.intervals[bucket.key] ?? 0,
      spend: (cohort: VisitCohort) => cohort.spend?.intervals[bucket.key] ?? null,
      shaded: true,
    })),
    {
      key: "not_returned",
      label: "Ещё не вернулись",
      title: copy.notReturnedTitle,
      count: (cohort: VisitCohort) => cohort.intervals.not_returned ?? 0,
      spend: () => null,
      shaded: false,
    },
  ];
}

/** Share of the largest value in the column, so every column shows its own differences between cohorts. */
function columnScales(columns: Column[], cohorts: VisitCohort[]): Record<string, number> {
  return Object.fromEntries(
    columns.map((column) => {
      const shares = cohorts.map((cohort) => {
        const count = column.count(cohort);
        return count === null || cohort.users <= 0 ? 0 : count / cohort.users;
      });
      return [column.key, Math.max(0, ...shares)];
    }),
  );
}

function shade(share: number, scale: number): CSSProperties | undefined {
  if (scale <= 0 || share <= 0) return undefined;
  const alpha = 0.04 + Math.min(share / scale, 1) * 0.24;
  return { backgroundColor: `rgba(79, 70, 229, ${alpha.toFixed(3)})` };
}

/** 1 234 567 → «1,2 млн», 45 300 → «45 тыс.», 350 → «350»: the cell is narrow, the exact figure is in the tooltip. */
function formatCompact(value: number): string {
  if (Math.abs(value) < 1000) return formatNumber(value);
  const tiers: [number, string][] = [
    [1e9, "млрд"],
    [1e6, "млн"],
    [1e3, "тыс."],
  ];
  for (const [size, label] of tiers) {
    const scaled = value / size;
    const text = scaled.toFixed(Math.abs(scaled) >= 100 ? 0 : 1);
    // 999 960 is «1,0 млн» after rounding, not «1000 тыс.», so the bigger tier is taken as soon as the rounded figure reaches 1.
    if (Math.abs(Number(text)) >= 1) return `${text.replace(".", ",").replace(/,0$/, "")} ${label}`;
  }
  return formatNumber(value);
}

function SpendLines({ spend, currency }: { spend: VisitCohortSpend; currency: string }) {
  const money = currencyLabel(currency);
  return (
    <span
      className="mt-1 block border-t border-slate-200/70 pt-1 text-xs leading-tight text-slate-500"
      title={`Потратили деньгами: ${formatNumber(spend.money)} ${money}. Потратили бонусами: ${formatNumber(spend.bonus)} бонусов`}
    >
      <span className="block whitespace-nowrap">
        {formatCompact(spend.money)} {money}
      </span>
      <span className="block whitespace-nowrap">{formatCompact(spend.bonus)} бон.</span>
    </span>
  );
}

function CohortCell({ column, cohort, scale, currency }: { column: Column; cohort: VisitCohort; scale: number; currency: string }) {
  const count = column.count(cohort);
  const spend = column.spend(cohort);
  if (count === null) {
    return (
      <td className={`${TD} text-slate-300`} title="Для всей когорты ещё не прошёл этот срок">
        —
      </td>
    );
  }
  const share = cohort.users > 0 ? count / cohort.users : 0;
  return (
    <td className={TD} style={column.shaded ? shade(share, scale) : undefined}>
      <span className="font-medium text-slate-900">{formatPercent(count, cohort.users)}</span>
      <span className="block text-xs text-slate-500">{formatNumber(count)}</span>
      {spend ? <SpendLines spend={spend} currency={currency} /> : null}
    </td>
  );
}

function TableSkeleton() {
  return (
    <div className="space-y-2 px-5 py-6" aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => (
        <Skeleton key={index} className="h-10 w-full" />
      ))}
    </div>
  );
}

export function VisitCohortsSection({ country }: { country: AnalyticsCountry }) {
  const [kind, setKind] = useState<Kind>("visits");
  const [audience, setAudience] = useState<Audience>("new");
  const [couponReturn, setCouponReturn] = useState<CouponReturn>("visit");
  const segment = kind === "coupon" ? COUPON_SEGMENT_OF[couponReturn][audience] : SEGMENT_OF[kind][audience];
  const cohorts = useVisitCohorts(segment);
  const data = cohorts.data;
  const [mode, setMode] = useState<Mode>("cumulative");
  const copy = COPY[segment];

  const rows = useMemo(() => (data ? data[country] : []), [data, country]);
  const columns = useMemo(() => (data ? columnsFor(mode, data, copy) : []), [data, mode, copy]);
  const scales = useMemo(() => columnScales(columns, rows), [columns, rows]);
  const hasGuests = rows.some((cohort) => cohort.users > 0);
  const hasSpend = rows.some((cohort) => Boolean(cohort.spend));
  const currency = data?.currency?.[country] ?? (country === "uz" ? "UZS" : "KZT");

  function exportCsv() {
    if (!data) return;
    const header = [
      "Когорта",
      "Гостей",
      ...columns.flatMap((column) => [
        `${column.label}, %`,
        `${column.label}, гостей`,
        ...(hasSpend ? [`${column.label}, потратили деньгами (${currencyLabel(currency)})`, `${column.label}, потратили бонусами`] : []),
      ]),
    ];
    const lines = rows.map((cohort) => [
      formatMonthTitle(cohort.month),
      cohort.users,
      ...columns.flatMap((column) => {
        const count = column.count(cohort);
        const spend = column.spend(cohort);
        const spendCells = hasSpend ? (spend ? [spend.money, spend.bonus] : ["—", "—"]) : [];
        return count === null ? ["—", "—", ...spendCells] : [formatPercent(count, cohort.users), count, ...spendCells];
      }),
    ]);
    downloadCsv(`${copy.fileName}-${country}-${mode}.csv`, [header, ...lines]);
  }

  return (
    <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm" aria-labelledby="visit-cohorts-title">
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-6">
        <div>
          <h3 id="visit-cohorts-title" className="text-base font-semibold text-slate-950">
            {copy.heading}
          </h3>
          <p className="mt-0.5 text-sm text-slate-500">
            {COUNTRY_TITLES[country]} · {copy.subtitle}
          </p>
          {data ? <p className="mt-1 text-xs font-medium text-slate-500">Данные на {formatShortDateTime(data.generated_at ?? "")}</p> : null}
        </div>
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          <Segmented options={MODES} value={mode} onChange={setMode} label="Вид таблицы возвратов" hideLabel />
          <button type="button" onClick={cohorts.reload} disabled={cohorts.loading} className={BUTTON}>
            <svg aria-hidden="true" className={`h-4 w-4 ${cohorts.loading ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M20 11a8 8 0 10-2.34 5.66" strokeLinecap="round" />
              <path d="M20 5v6h-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Обновить
          </button>
          <button type="button" onClick={exportCsv} disabled={data === null || !hasGuests} className={BUTTON}>
            <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 19h14" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            CSV
          </button>
        </div>
      </div>

      <div className="flex min-w-0 flex-wrap items-end gap-x-4 gap-y-3 border-t border-slate-100 px-4 py-3 sm:px-6">
        <Segmented options={KINDS} value={kind} onChange={setKind} label="Что считаем" scrollable />
        {kind === "coupon" ? <Segmented options={COUPON_RETURNS} value={couponReturn} onChange={setCouponReturn} label="Считать возвратом" /> : null}
        <Segmented options={AUDIENCES} value={audience} onChange={setAudience} label="Кто в когорте" />
      </div>

      {cohorts.error ? (
        <div className="border-t border-slate-100 px-5 py-3">
          <ErrorBanner message={`Возвраты гостей: ${cohorts.error}`} />
        </div>
      ) : null}

      {data === null && cohorts.loading ? <TableSkeleton /> : null}

      {data && !hasGuests ? <p className="border-t border-slate-100 px-5 py-12 text-center text-sm text-slate-500">{copy.empty}</p> : null}

      {data && hasGuests ? (
        <>
          <div className={`overflow-x-auto border-t border-slate-100 transition-opacity ${cohorts.loading ? "opacity-60" : ""}`} tabIndex={0} aria-label={copy.heading}>
            <table className="w-full text-sm" style={{ minWidth: `${160 + 96 * (columns.length + 1)}px` }}>
              <caption className="sr-only">{copy.caption}</caption>
              <thead>
                <tr className="border-b border-slate-100">
                  <th scope="col" className={`${TH} left-0 z-20 min-w-[10rem] !text-left`}>
                    Когорта
                  </th>
                  <th scope="col" className={TH} title={copy.guestsTitle}>
                    Гостей
                  </th>
                  {columns.map((column) => (
                    <th key={column.key} scope="col" className={TH} title={column.title}>
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((cohort) => (
                  <tr key={cohort.month} className="border-b border-slate-100 hover:bg-slate-50">
                    <th scope="row" className="sticky left-0 z-10 bg-white px-3 py-2 text-left font-medium text-slate-900 sm:px-4">
                      {formatMonthTitle(cohort.month)}
                      {cohort.in_progress ? <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">идёт месяц</span> : null}
                    </th>
                    <td className={`${TD} font-semibold text-slate-900`}>{formatNumber(cohort.users)}</td>
                    {columns.map((column) => (
                      <CohortCell key={column.key} column={column} cohort={cohort} scale={scales[column.key] ?? 0} currency={currency} />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-slate-100 px-5 py-3 text-xs leading-relaxed text-slate-500">
            {copy.note}{" "}
            {mode === "cumulative"
              ? `«≤30 дн.» — какая часть когорты вернулась не позже чем через 30 дней после ${copy.anchor}. Прочерк значит, что для всей когорты ещё не прошёл этот срок, а не что никто не вернулся.`
              : "Каждый гость попадает только в один интервал — по тому, через сколько дней он вернулся в первый раз. У свежих когорт большая часть в «Ещё не вернулись» просто потому, что не прошло времени."}
          </p>
          {hasSpend ? (
            <p className="border-t border-slate-100 px-5 py-3 text-xs leading-relaxed text-slate-500">
              Под числом гостей — сколько эти гости потратили деньгами ({currencyLabel(currency)}) и бонусами (бон., один бонус — один тенге). Считаются траты после {copy.anchor}, сам день {copy.anchor} не входит.{" "}
              {mode === "cumulative"
                ? "В «≤30 дн.» — траты за дни с 1-го по 30-й, в «≤60 дн.» — с 1-го по 60-й, и так далее; считаются только гости, вернувшиеся к этому сроку."
                : "В интервале — траты за дни этого интервала гостями, которые вернулись в первый раз в этом же интервале."}{" "}
              Деньги — оплаченные заказы гостя в любом источнике за вычетом возвратов, без оплаты бонусами; заказы другой страны пересчитаны по курсу на день заказа. Бонусы — списания без переводов другим гостям. Полные цифры видно во всплывающей подсказке.
            </p>
          ) : null}
        </>
      ) : null}
    </article>
  );
}
