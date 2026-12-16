import { Ticket } from 'lucide-react'
import { ShopHeader } from '@/components/shop/shop-header'
import { FeaturedShow } from '@/components/shop/featured-show'
import { EventCard } from '@/components/shop/event-card'
import { getPublicClient } from '@/lib/supabase/public'
import {
  EVENT_CATEGORIES,
  formatTicketDateRange,
  normalizeShowTitle,
  sessionDayKey,
  type EventCategory,
  type ShowEvent,
} from '@/lib/shop'

export const dynamic = 'force-dynamic'

type TicketSummary = {
  price: number
  quantity: number
  status: string
  session_date: string
}

type EventRow = ShowEvent & { tickets: TicketSummary[] }

export default async function HomePage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const params = await searchParams
  const q = (params.q ?? '').trim().slice(0, 100)
  const category: EventCategory | 'all' = EVENT_CATEGORIES.includes(params.category as EventCategory)
    ? (params.category as EventCategory)
    : 'all'

  let query = getPublicClient()
    .from('events')
    .select('id, title, artist, venue, date_range, category, poster_url, seat_map_url, created_at, tickets(price, quantity, status, session_date)')
    .order('created_at', { ascending: false })
  if (category !== 'all') query = query.eq('category', category)
  const { data, error } = await query

  const needle = q.toLowerCase()

  // Group by normalized Show title so the same Show always appears as a single card.
  const grouped = new Map<
    string,
    {
      event: ShowEvent
      tickets: TicketSummary[]
      latestCreatedAt: string
    }
  >()

  for (const row of (data ?? []) as EventRow[]) {
    const key = normalizeShowTitle(row.title)
    const rowTickets = row.tickets ?? []
    const existing = grouped.get(key)
    if (!existing) {
      grouped.set(key, {
        event: {
          id: row.id,
          title: row.title,
          artist: row.artist,
          venue: row.venue,
          date_range: row.date_range,
          category: row.category,
          poster_url: row.poster_url,
          seat_map_url: row.seat_map_url,
          created_at: row.created_at,
        },
        tickets: [...rowTickets],
        latestCreatedAt: row.created_at,
      })
    } else {
      existing.tickets.push(...rowTickets)
      if (row.created_at > existing.latestCreatedAt) {
        existing.latestCreatedAt = row.created_at
      }
      if (!existing.event.poster_url && row.poster_url) {
        existing.event.poster_url = row.poster_url
        existing.event.id = row.id
      }
      if (!existing.event.seat_map_url && row.seat_map_url) existing.event.seat_map_url = row.seat_map_url
      if (!existing.event.venue && row.venue) existing.event.venue = row.venue
      if (!existing.event.artist && row.artist) existing.event.artist = row.artist
      if (!existing.event.date_range && row.date_range) existing.event.date_range = row.date_range
    }
  }

  const shows = [...grouped.values()]
    .filter(
      ({ event }) =>
        !needle || [event.title, event.artist, event.venue].some((s) => (s ?? '').toLowerCase().includes(needle)),
    )
    .map(({ event, tickets, latestCreatedAt }) => {
      const available = tickets.filter((t) => t.status === 'available')
      const minPrice = available.length ? Math.min(...available.map((t) => Number(t.price))) : null
      const remainingCount = available.reduce((sum, t) => sum + Number(t.quantity || 0), 0)
      const activeDates = (available.length ? available : tickets).map((t) => t.session_date)
      const sessionCount = new Set(activeDates.map((d) => sessionDayKey(d))).size
      const dateRange = formatTicketDateRange(activeDates) || event.date_range

      return {
        event,
        minPrice,
        remainingCount,
        sessionCount,
        dateRange,
        latestCreatedAt,
      }
    })
    .sort((a, b) => {
      const aHas = a.remainingCount > 0 ? 1 : 0
      const bHas = b.remainingCount > 0 ? 1 : 0
      if (aHas !== bHas) return bHas - aHas
      return b.latestCreatedAt.localeCompare(a.latestCreatedAt)
    })

  // Spotlight the top show on browse views (skip during search so results stay direct).
  const featured = !q && shows.length > 0 ? shows[0] : null
  const gridShows = featured ? shows.slice(1) : shows

  return (
    <div className="min-h-dvh bg-background">
      <ShopHeader q={q} category={category} />
      <main className="mx-auto max-w-6xl px-4 py-6 md:py-8">
        {error ? (
          <p role="alert" className="rounded-2xl border border-destructive/20 bg-card py-16 text-center text-sm text-destructive">
            載入演出失敗，請稍後再試。
          </p>
        ) : shows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-card py-20 text-center text-muted-foreground shadow-sm">
            <Ticket className="size-10 text-primary/40" aria-hidden />
            <p className="text-sm">{q ? '搵唔到相關演出，試吓第二個關鍵字。' : '暫時未有演出上架，遲啲再嚟睇吓！'}</p>
          </div>
        ) : (
          <>
            {featured && (
              <FeaturedShow
                event={featured.event}
                minPrice={featured.minPrice}
                remainingCount={featured.remainingCount}
                sessionCount={featured.sessionCount}
                dateRange={featured.dateRange}
              />
            )}

            {gridShows.length > 0 && (
              <section aria-label={q ? '搜尋結果' : '更多演出'}>
                <div className="mb-4 flex items-baseline justify-between gap-3">
                  <h2 className="text-lg font-bold tracking-tight text-foreground">
                    {q ? `「${q}」嘅搜尋結果` : featured ? '更多熱門演出' : '熱門演出'}
                  </h2>
                  <span className="rounded-full bg-secondary px-3 py-0.5 text-xs font-semibold text-secondary-foreground">
                    {q ? `${gridShows.length} 個演出` : `共 ${shows.length} 個演出`}
                  </span>
                </div>

                <ul className="grid grid-cols-2 gap-3.5 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
                  {gridShows.map(({ event, minPrice, remainingCount, sessionCount, dateRange }) => (
                    <EventCard
                      key={event.id}
                      event={event}
                      minPrice={minPrice}
                      remainingCount={remainingCount}
                      sessionCount={sessionCount}
                      dateRange={dateRange}
                    />
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}
