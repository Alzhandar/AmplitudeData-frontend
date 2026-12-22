"use client";

import { useState } from "react";

import { Skeleton } from "@/features/common/components/ui/Skeleton";
import { formatFullDate, formatNumber, formatShortDateTime } from "../app-metrics-format";
import { useAppMetricsStoreReviews } from "../hooks";
import { DateRange } from "../period";
import { STORE_LABELS } from "../store-page-data";
import { STORE_OPTIONS } from "../store-stats-data";
import { StoreReview, StoreReviewsQuery, StoreSelection } from "../types";
import { ErrorBanner } from "./error-banner";
import { Segmented } from "./Segmented";

type StoreReviewsSectionProps = {
  range: DateRange;
};

const PAGE_SIZE = 20;
const MAX_LIMIT = 200;
const STARS = ["5", "4", "3", "2", "1"] as const;
type RatingFilter = "all" | (typeof STARS)[number];

const RATING_OPTIONS: { value: RatingFilter; label: string; title?: string }[] = [
  { value: "all", label: "Все" },
  ...STARS.map((star) => ({ value: star, label: `${star}★`, title: `Только отзывы с оценкой ${star}` })),
];

/** The App Store gives a three-letter country code, Google gives none. */
const TERRITORIES: Record<string, string> = { KAZ: "Казахстан", UZB: "Узбекистан", RUS: "Россия", USA: "США", KGZ: "Кыргызстан", TJK: "Таджикистан" };

function Stars({ rating }: { rating: number }) {
  return (
    <span className="whitespace-nowrap text-amber-500" role="img" aria-label={`Оценка ${rating} из 5`}>
      {"★".repeat(rating)}
      <span className="text-slate-300">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

function ReviewCard({ review }: { review: StoreReview }) {
  const territory = review.territory ? (TERRITORIES[review.territory] ?? review.territory) : "";
  return (
    <li className="px-5 py-4 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <Stars rating={review.rating} />
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{STORE_LABELS[review.store]}</span>
        <span className="text-slate-500">{formatShortDateTime(review.created_at)}</span>
        {review.app_version ? <span className="text-slate-400">версия {review.app_version}</span> : null}
        {territory ? <span className="text-slate-400">{territory}</span> : null}
      </div>
      {review.title ? <p className="mt-1.5 text-sm font-semibold text-slate-900">{review.title}</p> : null}
      {review.body ? <p className="mt-1 whitespace-pre-line break-words text-sm leading-6 text-slate-700">{review.body}</p> : null}
      {!review.title && !review.body ? <p className="mt-1.5 text-sm text-slate-400">Оценка без текста</p> : null}
      {review.reply_body ? (
        <div className="mt-2.5 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">
          <p className="text-xs font-medium text-slate-500">
            Ответ разработчика{review.replied_at ? `, ${formatShortDateTime(review.replied_at)}` : ""}
          </p>
          <p className="mt-1 whitespace-pre-line break-words leading-6">{review.reply_body}</p>
        </div>
      ) : null}
    </li>
  );
}

export function StoreReviewsSection({ range }: StoreReviewsSectionProps) {
  const [store, setStore] = useState<StoreSelection>("all");
  const [rating, setRating] = useState<RatingFilter>("all");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const query: StoreReviewsQuery = { startDate: range.start, endDate: range.end, store, rating: rating === "all" ? null : Number(rating), limit };
  const reviews = useAppMetricsStoreReviews(query);
  const data = reviews.data;
  const firstLoad = reviews.loading && data === null;
  const rangeText = `${formatFullDate(range.start)} – ${formatFullDate(range.end)}`;
  const shown = data?.reviews.length ?? 0;
  const canShowMore = data !== null && shown < data.matching && limit < MAX_LIMIT;
  const biggest = data ? Math.max(1, ...STARS.map((star) => data.by_rating[star])) : 1;

  // A new filter starts the list over from the newest reviews.
  const changeStore = (value: StoreSelection) => {
    setStore(value);
    setLimit(PAGE_SIZE);
  };
  const changeRating = (value: RatingFilter) => {
    setRating(value);
    setLimit(PAGE_SIZE);
  };

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-busy={reviews.loading}>
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h3 className="text-base font-semibold text-slate-950">Отзывы</h3>
          <p className="mt-0.5 text-sm text-slate-500">{rangeText} · по всем странам</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented options={STORE_OPTIONS} value={store} onChange={changeStore} label="Магазин отзывов" hideLabel />
          <Segmented options={RATING_OPTIONS} value={rating} onChange={changeRating} label="Оценка" hideLabel />
        </div>
      </div>

      {reviews.error ? (
        <div className="border-b border-slate-100 px-5 py-3">
          <ErrorBanner message={`Отзывы: ${reviews.error}`} />
        </div>
      ) : null}

      <div className="grid gap-4 border-b border-slate-100 px-5 py-4 sm:grid-cols-[10rem_1fr] sm:px-6">
        <div>
          <p className="text-sm font-medium text-slate-600">Отзывов за период</p>
          {firstLoad || !data ? (
            <Skeleton className="mt-2 h-8 w-20" />
          ) : (
            <>
              <p className="mt-1 text-2xl font-bold tracking-tight text-slate-950">{formatNumber(data.total)}</p>
              <p className="mt-0.5 text-sm text-slate-500">
                {data.average !== null ? `средняя оценка ${data.average.toFixed(2).replace(".", ",")}` : "оценок нет"}
              </p>
            </>
          )}
        </div>
        <ul className={`space-y-1.5 transition-opacity ${reviews.stale ? "opacity-50" : ""}`} aria-label="Сколько отзывов с каждой оценкой">
          {STARS.map((star) => {
            const value = data?.by_rating[star] ?? 0;
            return (
              <li key={star} className="flex items-center gap-3 text-sm">
                <span className="w-8 shrink-0 tabular-nums text-slate-600">{star}★</span>
                <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <span className="block h-full rounded-full bg-amber-400" style={{ width: `${(value / biggest) * 100}%` }} />
                </span>
                <span className="w-10 shrink-0 text-right tabular-nums text-slate-700">{data ? formatNumber(value) : "—"}</span>
              </li>
            );
          })}
        </ul>
      </div>

      {firstLoad ? (
        <div className="space-y-3 px-5 py-5" aria-hidden="true">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : data && data.reviews.length > 0 ? (
        <ul className={`divide-y divide-slate-100 transition-opacity ${reviews.stale ? "opacity-50" : ""}`}>
          {data.reviews.map((review) => (
            <ReviewCard key={`${review.store}-${review.created_at}-${review.body.slice(0, 24)}`} review={review} />
          ))}
        </ul>
      ) : reviews.error ? null : (
        <p className="px-5 py-8 text-center text-sm text-slate-500">
          {data && data.total > 0 ? "Отзывов с такой оценкой за период нет." : "За выбранный период отзывов нет."}
        </p>
      )}

      {canShowMore ? (
        <div className="border-t border-slate-100 px-5 py-3 text-center sm:px-6">
          <button
            type="button"
            onClick={() => setLimit((value) => Math.min(value + PAGE_SIZE, MAX_LIMIT))}
            disabled={reviews.loading}
            className="inline-flex h-11 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            Показать ещё · {formatNumber(shown)} из {formatNumber(data?.matching ?? 0)}
          </button>
        </div>
      ) : null}

      <details className="border-t border-slate-100 px-5 py-3 sm:px-6">
        <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-700">Как считается</summary>
        <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-500">
          <p>
            Это отзывы людей, оставленные в магазинах за выбранный период (по дате отзыва), с ответом разработчика, если он есть. Имён авторов мы не сохраняем.
            Страна здесь не применяется: Google страну автора не присылает, у Apple она указана в отзыве.
          </p>
          <p>
            Средняя оценка здесь — среднее по этим отзывам, а не общая оценка приложения в магазине (она в блоке «Оценки и сбои»): оценки без текста в отзывы не попадают.
            Google отдаёт отзывы помесячными файлами, Apple — последние отзывы через App Store Connect.
            {data?.synced_at ? ` Загружено ${formatShortDateTime(data.synced_at)}.` : ""}
          </p>
        </div>
      </details>
    </article>
  );
}
