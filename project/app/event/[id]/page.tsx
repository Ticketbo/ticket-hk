import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowLeft, CalendarDays, MapPin, Mic2, Music } from 'lucide-react'
import { getPublicClient } from '@/lib/supabase/public'
import { CATEGORY_LABEL, SHOP_NAME, UUID_RE, type ShowEvent, type Ticket } from '@/lib/shop'
import { SeatMap } from '@/components/event/seat-map'
import { TicketList } from '@/components/event/ticket-list'

export const dynamic = 'force-dynamic'

async function getEvent(id: string) {
  if (!UUID_RE.test(id)) return null
  const { data } = await getPublicClient()
    .from('events')
    .select('id, title, artist, venue, date_range, category, poster_url, seat_map_url, created_at')
    .eq('id', id)
    .maybeSingle()
  return data as ShowEvent | null
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const event = await getEvent((await params).id)
  return { title: event ? `${event.title} 門票 | ${SHOP_NAME}` : SHOP_NAME }
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const event = await getEvent(id)
  if (!event) notFound()

  const { data: tickets } = await getPublicClient()
    .from('tickets')
    .select('id, event_id, session_date, section, seat_note, ticket_type, quantity, price, status, created_at')
    .eq('event_id', id)
    .order('session_date', { ascending: true })

  return (
    <div className="min-h-dvh bg-muted">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-2 py-2">
          <Link href="/" className="flex size-10 items-center justify-center rounded-full hover:bg-primary-foreground/10" aria-label="返回首頁">
            <ArrowLeft className="size-5" />
          </Link>
          <span className="text-sm font-semibold">{SHOP_NAME}</span>
        </div>
        <div className="mx-auto flex max-w-6xl gap-4 px-4 pt-2 pb-6">
          <div className="aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-xl bg-primary-foreground/10 md:w-36">
            {event.poster_url ? (
              <img src={event.poster_url} alt={`${event.title} 海報`} className="size-full object-cover" />
            ) : (
              <div className="flex size-full items-center justify-center">
                <Music className="size-8 opacity-60" aria-hidden />
              </div>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="self-start rounded-md bg-success px-2 py-0.5 text-xs font-semibold text-success-foreground">
              {CATEGORY_LABEL[event.category]}
            </span>
            <h1 className="text-xl leading-tight font-bold text-balance md:text-3xl">{event.title}</h1>
            <dl className="flex flex-col gap-1 text-sm text-primary-foreground/80">
              {event.artist && (
                <div className="flex items-center gap-1.5">
                  <dt className="sr-only">歌手 / 單位</dt>
                  <Mic2 className="size-4 shrink-0" aria-hidden />
                  <dd>{event.artist}</dd>
                </div>
              )}
              {event.venue && (
                <div className="flex items-center gap-1.5">
                  <dt className="sr-only">場地</dt>
                  <MapPin className="size-4 shrink-0" aria-hidden />
                  <dd>{event.venue}</dd>
                </div>
              )}
              {event.date_range && (
                <div className="flex items-center gap-1.5">
                  <dt className="sr-only">日期</dt>
                  <CalendarDays className="size-4 shrink-0" aria-hidden />
                  <dd>{event.date_range}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 lg:flex-row lg:items-start lg:gap-6 lg:py-6">
        <div className="lg:sticky lg:top-4 lg:w-5/12">
          <SeatMap src={event.seat_map_url} title={event.title} />
        </div>
        <div className="min-w-0 flex-1">
          <TicketList tickets={(tickets ?? []) as Ticket[]} />
        </div>
      </main>
    </div>
  )
}
