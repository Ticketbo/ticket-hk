import { Ticket } from 'lucide-react'
import { ShopHeader } from '@/components/shop/shop-header'
import { EventCard } from '@/components/shop/event-card'
import { getPublicClient } from '@/lib/supabase/public'
import { EVENT_CATEGORIES, type EventCategory, type ShowEvent } from '@/lib/shop'

export const dynamic = 'force-dynamic'

type EventRow = ShowEvent & { tickets: { price: number; status: string }[] }

export default async function HomePage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const params = await searchParams
  const q = (params.q ?? '').trim().slice(0, 100)
  const category: EventCategory | 'all' = EVENT_CATEGORIES.includes(params.category as EventCategory)
    ? (params.category as EventCategory)
    : 'all'

  let query = getPublicClient()
    .from('events')
    .select('id, title, artist, venue, date_range, category, poster_url, seat_map_url, created_at, tickets(price, status)')
    .order('created_at', { ascending: false })
  if (category !== 'all') query = query.eq('category', category)
  const { data, error } = await query

  const needle = q.toLowerCase()
  const events = ((data ?? []) as EventRow[])
    .filter((e) => !needle || [e.title, e.artist, e.venue].some((s) => s.toLowerCase().includes(needle)))
    .map((e) => {
      const prices = e.tickets.filter((t) => t.status === 'available').map((t) => Number(t.price))
      return { event: e, minPrice: prices.length ? Math.min(...prices) : null }
    })

  return (
    <div className="min-h-dvh bg-background">
      <ShopHeader q={q} category={category} />
      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold">{q ? `「${q}」嘅搜尋結果` : '熱門演出'}</h2>
          <span className="text-sm text-muted-foreground">{events.length} 個演出</span>
        </div>

        {error ? (
          <p role="alert" className="py-16 text-center text-sm text-destructive">
            載入演出失敗，請稍後再試。
          </p>
        ) : events.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-20 text-center text-muted-foreground">
            <Ticket className="size-10" aria-hidden />
            <p className="text-sm">{q ? '搵唔到相關演出，試吓第二個關鍵字。' : '暫時未有演出上架，遲啲再嚟睇吓！'}</p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
            {events.map(({ event, minPrice }) => (
              <EventCard key={event.id} event={event} minPrice={minPrice} />
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}
