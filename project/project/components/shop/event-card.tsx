import Link from 'next/link'
import { CalendarDays, MapPin, Music } from 'lucide-react'
import { CATEGORY_LABEL, formatPrice, type ShowEvent } from '@/lib/shop'

export function EventCard({ event, minPrice }: { event: ShowEvent; minPrice: number | null }) {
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
        </div>
        <div className="flex flex-1 flex-col gap-1.5 p-3">
          <h2 className="line-clamp-2 text-sm leading-snug font-bold md:text-base">{event.title}</h2>
          {event.venue && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{event.venue}</span>
            </p>
          )}
          {event.date_range && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarDays className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{event.date_range}</span>
            </p>
          )}
          <div className="mt-auto pt-2">
            {minPrice !== null ? (
              <p className="text-base font-bold text-success">
                {formatPrice(minPrice)}
                <span className="ml-0.5 text-xs font-medium text-muted-foreground"> 起</span>
              </p>
            ) : (
              <p className="text-sm font-semibold text-muted-foreground">暫時售罄</p>
            )}
          </div>
        </div>
      </Link>
    </li>
  )
}
