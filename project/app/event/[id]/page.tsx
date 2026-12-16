import { cache } from 'react'
import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowLeft, CalendarDays, MapPin, Mic2, Music, Ticket as TicketIcon } from 'lucide-react'
import { getPublicClient } from '@/lib/supabase/public'
import {
  CATEGORY_LABEL,
  SHOP_NAME,
  UUID_RE,
  formatPrice,
  formatTicketDateRange,
  normalizeShowTitle,
  sessionDayKey,
  type ShowEvent,
  type Ticket,
} from '@/lib/shop'
import { SeatMap } from '@/components/event/seat-map'
import { TicketList } from '@/components/event/ticket-list'

export const dynamic = 'force-dynamic'

const getShowWithSiblings = cache(async (id: string) => {
  if (!UUID_RE.test(id)) return null
  const supabase = getPublicClient()
  const { data } = await supabase
    .from('events')
    .select('id, title, artist, venue, date_range, category, poster_url, seat_map_url, created_at')
    .eq('id', id)
    .maybeSingle()
  if (!data) return null

  const primary = data as ShowEvent
  const norm = normalizeShowTitle(primary.title)

  // Defensively check for any legacy duplicate Show rows with the exact same normalized title.
  const { data: allEvents } = await supabase
    .from('events')
    .select('id, title, artist, venue, date_range, category, poster_url, seat_map_url, created_at')

  const siblings = ((allEvents ?? []) as ShowEvent[]).filter((e) => normalizeShowTitle(e.title) === norm)
  const eventIds = siblings.length > 0 ? siblings.map((e) => e.id) : [primary.id]

  const merged: ShowEvent = { ...primary }
  for (const s of siblings) {
    if (!merged.poster_url && s.poster_url) merged.poster_url = s.poster_url
    if (!merged.seat_map_url && s.seat_map_url) merged.seat_map_url = s.seat_map_url
    if (!merged.venue && s.venue) merged.venue = s.venue
    if (!merged.artist && s.artist) merged.artist = s.artist
    if (!merged.date_range && s.date_range) merged.date_range = s.date_range
  }

  return { event: merged, eventIds }
})

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const res = await getShowWithSiblings((await params).id)
  return { title: res ? `${res.event.title} 門票 | ${SHOP_NAME}` : SHOP_NAME }
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const show = await getShowWithSiblings(id)
  if (!show) notFound()

  const { event, eventIds } = show

  const { data: ticketsData } = await getPublicClient()
    .from('tickets')
    .select('id, event_id, session_date, section, seat_note, ticket_type, quantity, price, status, created_at')
    .in('event_id', eventIds)
    .order('session_date', { ascending: true })

  const tickets = (ticketsData ?? []) as Ticket[]
  const availableTickets = tickets.filter((t) => t.status === 'available')
  const minPrice = availableTickets.length ? Math.min(...availableTickets.map((t) => Number(t.price))) : null
  const remainingCount = availableTickets.reduce((sum, t) => sum + Number(t.quantity || 0), 0)
  const activeDates = (availableTickets.length ? availableTickets : tickets).map((t) => t.session_date)
  const sessionCount = new Set(activeDates.map((d) => sessionDayKey(d))).size
  const displayDateRange = formatTicketDateRange(activeDates) || event.date_range

  return (
    <div className="min-h-dvh bg-background">
      <header className="relative overflow-hidden bg-gradient-to-br from-[#130D36] via-[#2D207F] to-[#6D28D9] text-white">
        {event.poster_url && (
          <img
            src={event.poster_url}
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-0 size-full scale-110 object-cover opacity-20 blur-2xl"
          />
        )}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#130D36]/60 via-[#24186B]/75 to-[#1E155A]/90"
        />
        <div className="relative mx-auto flex max-w-6xl items-center gap-2 px-2 py-2.5">
          <Link href="/" className="flex size-10 items-center justify-center rounded-full hover:bg-white/10" aria-label="返回首頁">
            <ArrowLeft className="size-5" />
          </Link>
          <span className="text-sm font-bold tracking-tight">{SHOP_NAME}</span>
        </div>
        <div className="relative mx-auto flex max-w-6xl gap-4 px-4 pt-2 pb-7 md:gap-6">
          <div className="aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-2xl bg-white/10 shadow-2xl shadow-black/40 ring-1 ring-white/25 md:w-36">
            {event.poster_url ? (
              <img src={event.poster_url} alt={`${event.title} 海報`} className="size-full object-cover" />
            ) : (
              <div className="flex size-full items-center justify-center">
                <Music className="size-8 opacity-60" aria-hidden />
              </div>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="self-start rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
              {CATEGORY_LABEL[event.category]}
            </span>
            <h1 className="text-xl leading-tight font-extrabold tracking-tight text-balance md:text-3xl">{event.title}</h1>
            <dl className="flex flex-col gap-1 text-sm text-indigo-100/85">
              {event.artist && (
                <div className="flex items-center gap-1.5">
                  <dt className="sr-only">歌手 / 單位</dt>
                  <Mic2 className="size-4 shrink-0 text-violet-300" aria-hidden />
                  <dd>{event.artist}</dd>
                </div>
              )}
              {event.venue && (
                <div className="flex items-center gap-1.5">
                  <dt className="sr-only">場地</dt>
                  <MapPin className="size-4 shrink-0 text-violet-300" aria-hidden />
                  <dd>{event.venue}</dd>
                </div>
              )}
              {displayDateRange && (
                <div className="flex items-center gap-1.5">
                  <dt className="sr-only">日期</dt>
                  <CalendarDays className="size-4 shrink-0 text-violet-300" aria-hidden />
                  <dd>
                    {displayDateRange}
                    {sessionCount > 1 && <span className="ml-1.5 text-indigo-200/75">（共 {sessionCount} 個場次）</span>}
                  </dd>
                </div>
              )}
            </dl>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {minPrice !== null ? (
                <span className="inline-flex items-baseline gap-1 rounded-xl border border-emerald-400/30 bg-emerald-500/20 px-3 py-1 text-sm font-extrabold text-emerald-200 backdrop-blur-sm">
                  {formatPrice(minPrice)}
                  <span className="text-xs font-medium text-emerald-100/80">起</span>
                </span>
              ) : (
                <span className="inline-flex items-center rounded-xl bg-white/10 px-3 py-1 text-xs font-semibold text-white/80">
                  暫時售罄
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/12 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                <TicketIcon className="size-3.5 text-emerald-300" aria-hidden />
                剩餘 {remainingCount} 張門票
              </span>
            </div>
          </div>
        </div>
      </header>

      <main
        className={
          event.seat_map_url
            ? 'mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 lg:flex-row lg:items-start lg:gap-6 lg:py-6'
            : 'mx-auto max-w-3xl px-4 py-4 lg:py-6'
        }
      >
        {event.seat_map_url && (
          <div className="lg:sticky lg:top-4 lg:w-5/12">
            <SeatMap src={event.seat_map_url} title={event.title} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <TicketList tickets={tickets} eventTitle={event.title} />
        </div>
      </main>
    </div>
  )
}
