import Link from 'next/link'
import { ArrowRight, CalendarDays, Flame, MapPin, Mic2, Music, Ticket } from 'lucide-react'
import { CATEGORY_LABEL, formatPrice, type ShowEvent } from '@/lib/shop'

export function FeaturedShow({
  event,
  minPrice,
  remainingCount,
  sessionCount,
  dateRange,
}: {
  event: ShowEvent
  minPrice: number | null
  remainingCount: number
  sessionCount: number
  dateRange: string
}) {
  const isLowStock = remainingCount > 0 && remainingCount <= 4

  return (
    <section aria-label="精選焦點演出" className="mb-8">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-base font-bold tracking-tight text-foreground md:text-lg">
          <span className="flex size-6 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm">
            <Flame className="size-3.5" aria-hidden />
          </span>
          精選焦點演出
        </h2>
        <span className="text-xs font-medium text-muted-foreground">熱門推薦</span>
      </div>

      <Link
        href={`/event/${event.id}`}
        className="group relative block overflow-hidden rounded-3xl border border-indigo-200/70 bg-gradient-to-br from-[#191145] via-[#2D1F7E] to-[#5B21B6] text-white shadow-xl shadow-indigo-950/15 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-indigo-950/25 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {/* Ambient Blurred Poster Backdrop */}
        {event.poster_url && (
          <img
            src={event.poster_url}
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-0 size-full scale-110 object-cover opacity-30 blur-2xl transition-transform duration-500 group-hover:scale-115"
          />
        )}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#130D36]/92 via-[#24186B]/82 to-[#4C1D95]/72"
        />

        <div className="relative flex flex-col gap-5 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-6 md:p-7">
          {/* Elevated Sharp Poster */}
          <div className="mx-auto aspect-[3/4] w-40 shrink-0 overflow-hidden rounded-2xl bg-white/10 shadow-2xl shadow-black/40 ring-1 ring-white/25 transition-transform duration-300 group-hover:scale-[1.03] sm:mx-0 sm:w-44 md:w-52">
            {event.poster_url ? (
              <img
                src={event.poster_url}
                alt={`${event.title} 海報`}
                className="size-full object-cover"
              />
            ) : (
              <div className="flex size-full items-center justify-center text-white/60">
                <Music className="size-12" aria-hidden />
              </div>
            )}
          </div>

          {/* Info & Primary Action */}
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-fuchsia-500 to-violet-500 px-3 py-0.5 text-xs font-bold text-white shadow-sm">
                <Flame className="size-3" aria-hidden />
                焦點推薦
              </span>
              <span className="rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 text-xs font-semibold text-white/95 backdrop-blur-sm">
                {CATEGORY_LABEL[event.category]}
              </span>
              {sessionCount > 1 && (
                <span className="rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 text-xs font-semibold text-white/95 backdrop-blur-sm">
                  {sessionCount} 個場次
                </span>
              )}
            </div>

            <h3 className="text-2xl leading-snug font-extrabold tracking-tight text-balance md:text-3xl">
              {event.title}
            </h3>

            <dl className="flex flex-col gap-1.5 text-sm text-indigo-100/90">
              {event.artist && (
                <div className="flex items-center gap-2">
                  <dt className="sr-only">歌手 / 單位</dt>
                  <Mic2 className="size-4 shrink-0 text-violet-300" aria-hidden />
                  <dd className="truncate font-medium">{event.artist}</dd>
                </div>
              )}
              {event.venue && (
                <div className="flex items-center gap-2">
                  <dt className="sr-only">場地</dt>
                  <MapPin className="size-4 shrink-0 text-violet-300" aria-hidden />
                  <dd className="truncate">{event.venue}</dd>
                </div>
              )}
              {dateRange && (
                <div className="flex items-center gap-2">
                  <dt className="sr-only">日期</dt>
                  <CalendarDays className="size-4 shrink-0 text-violet-300" aria-hidden />
                  <dd className="truncate">{dateRange}</dd>
                </div>
              )}
            </dl>

            <div className="mt-1 flex flex-wrap items-end justify-between gap-4 border-t border-white/15 pt-4">
              <div className="flex flex-col gap-1">
                {minPrice !== null ? (
                  <p className="text-2xl leading-none font-extrabold text-emerald-300 md:text-3xl">
                    {formatPrice(minPrice)}
                    <span className="ml-1 text-sm font-medium text-indigo-100/80">起</span>
                  </p>
                ) : (
                  <p className="text-lg font-bold text-white/70">暫時售罄</p>
                )}
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-100/85">
                  <Ticket className="size-3.5 text-emerald-300" aria-hidden />
                  {remainingCount === 0
                    ? '剩餘 0 張'
                    : isLowStock
                      ? `僅餘 ${remainingCount} 張現貨，手快有！`
                      : `現貨剩餘 ${remainingCount} 張`}
                </span>
              </div>

              <span className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 text-sm font-bold text-white shadow-lg shadow-emerald-950/30 transition-all group-hover:brightness-110">
                立即揀位 / 出價
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </span>
            </div>
          </div>
        </div>
      </Link>
    </section>
  )
}
