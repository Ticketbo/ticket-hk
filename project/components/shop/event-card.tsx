import Link from 'next/link'
import { CalendarDays, MapPin, Music, Ticket } from 'lucide-react'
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
        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <div className="relative aspect-[3/4] overflow-hidden bg-muted">
          {event.poster_url ? (
            <img
              src={event.poster_url}
              alt={`${event.title} 海報`}
              className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <Music className="size-10" aria-hidden />
            </div>
          )}
          <span className="absolute top-2 left-2 rounded-md bg-primary/90 px-2 py-0.5 text-xs font-semibold text-primary-foreground">
            {CATEGORY_LABEL[event.category]}
          </span>
          {sessionCount > 1 && (
            <span className="absolute top-2 right-2 rounded-md bg-foreground/75 px-2 py-0.5 text-xs font-semibold text-background backdrop-blur-xs">
              {sessionCount} 個場次
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-1.5 p-3">
          <h2 className="line-clamp-2 text-sm leading-snug font-bold md:text-base">{event.title}</h2>
          {event.venue && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{event.venue}</span>
            </p>
          )}
          {dateRange && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarDays className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{dateRange}</span>
            </p>
          )}

          <div className="mt-auto flex flex-wrap items-center justify-between gap-1.5 border-t border-border/70 pt-2.5">
            {minPrice !== null ? (
              <p className="text-base leading-none font-bold text-success">
                {formatPrice(minPrice)}
                <span className="ml-0.5 text-xs font-medium text-muted-foreground">起</span>
              </p>
            ) : (
              <p className="text-sm font-semibold text-muted-foreground">暫時售罄</p>
            )}

            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                remainingCount === 0
                  ? 'bg-muted text-muted-foreground'
                  : isLowStock
                    ? 'bg-warning/20 text-warning-foreground'
                    : 'bg-success/10 text-success',
              )}
            >
              <Ticket className="size-3" aria-hidden />
              {remainingCount === 0 ? '剩餘 0 張' : isLowStock ? `僅餘 ${remainingCount} 張` : `剩餘 ${remainingCount} 張`}
            </span>
          </div>
        </div>
      </Link>
    </li>
  )
}
