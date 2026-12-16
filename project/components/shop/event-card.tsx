import Link from 'next/link'
import { ArrowUpRight, CalendarDays, MapPin, Music, Ticket } from 'lucide-react'
import { CATEGORY_LABEL, formatPrice, type ShowEvent } from '@/lib/shop'
import { cn } from '@/lib/utils'

export function EventCard({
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
    <li>
      <Link
        href={`/event/${event.id}`}
        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm shadow-indigo-950/5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl hover:shadow-indigo-950/10 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <div className="relative aspect-[3/4] overflow-hidden bg-muted">
          {event.poster_url ? (
            <img
              src={event.poster_url}
              alt={`${event.title} 海報`}
              className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="flex size-full items-center justify-center bg-gradient-to-br from-indigo-100 to-violet-100 text-primary/40">
              <Music className="size-10" aria-hidden />
            </div>
          )}

          {/* Subtle bottom scrim for sharp badge legibility */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#130D36]/80 via-[#130D36]/25 to-transparent"
          />

          <span className="absolute top-2.5 left-2.5 rounded-full border border-white/20 bg-[#181147]/75 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
            {CATEGORY_LABEL[event.category]}
          </span>

          {sessionCount > 1 && (
            <span className="absolute top-2.5 right-2.5 rounded-full border border-white/20 bg-violet-600/85 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
              {sessionCount} 場
            </span>
          )}

          {/* Stock badge floating neatly on poster bottom-left */}
          <span
            className={cn(
              'absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md',
              remainingCount === 0
                ? 'bg-black/60 text-white/80'
                : isLowStock
                  ? 'bg-amber-400/95 text-amber-950'
                  : 'bg-emerald-500/90 text-white',
            )}
          >
            <Ticket className="size-3" aria-hidden />
            {remainingCount === 0 ? '已售罄' : isLowStock ? `僅餘 ${remainingCount} 張` : `剩餘 ${remainingCount} 張`}
          </span>
        </div>

        <div className="flex flex-1 flex-col gap-1.5 p-3.5">
          <h2 className="line-clamp-2 text-sm leading-snug font-bold text-foreground transition-colors group-hover:text-primary md:text-base">
            {event.title}
          </h2>
          {event.venue && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3.5 shrink-0 text-primary/60" aria-hidden />
              <span className="truncate">{event.venue}</span>
            </p>
          )}
          {dateRange && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarDays className="size-3.5 shrink-0 text-primary/60" aria-hidden />
              <span className="truncate">{dateRange}</span>
            </p>
          )}

          <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/70 pt-2.5">
            {minPrice !== null ? (
              <p className="text-base leading-none font-extrabold text-success md:text-lg">
                {formatPrice(minPrice)}
                <span className="ml-0.5 text-xs font-medium text-muted-foreground">起</span>
              </p>
            ) : (
              <p className="text-sm font-semibold text-muted-foreground">暫時售罄</p>
            )}

            <span
              aria-hidden
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-primary transition-all group-hover:bg-primary group-hover:text-primary-foreground"
            >
              <ArrowUpRight className="size-4" />
            </span>
          </div>
        </div>
      </Link>
    </li>
  )
}
