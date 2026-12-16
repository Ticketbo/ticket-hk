import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowLeft } from 'lucide-react'
import { CheckoutSection } from '@/components/checkout/checkout-form'
import { getPublicClient } from '@/lib/supabase/public'
import { SHOP_NAME, UUID_RE, type ShowEvent, type Ticket } from '@/lib/shop'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: `結帳 | ${SHOP_NAME}` }

type TicketWithEvent = Ticket & { events: Pick<ShowEvent, 'id' | 'title' | 'venue' | 'poster_url'> | null }

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ ticketId?: string }> }) {
  const { ticketId = '' } = await searchParams
  let ticket: TicketWithEvent | null = null
  if (UUID_RE.test(ticketId)) {
    const { data } = await getPublicClient()
      .from('tickets')
      .select('id, event_id, session_date, section, seat_note, ticket_type, quantity, price, status, created_at, events(id, title, venue, poster_url)')
      .eq('id', ticketId)
      .maybeSingle()
    ticket = data as unknown as TicketWithEvent | null
  }

  const event = ticket?.events ?? null

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 flex items-center gap-2 bg-gradient-to-r from-[#16103B] via-[#2D207F] to-[#5B21B6] px-2 py-2.5 text-white shadow-md shadow-indigo-950/15">
        <Link
          href={event ? `/event/${event.id}` : '/'}
          className="flex size-10 items-center justify-center rounded-full hover:bg-white/10"
          aria-label="返回"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="text-base font-bold">結帳</h1>
      </header>

      <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-5">
        {!ticket || !event ? (
          <Notice text="搵唔到呢組門票。" />
        ) : ticket.status !== 'available' ? (
          <Notice text={ticket.status === 'sold' ? '呢組門票已售出。' : '呢組門票而家 Hold 緊，暫時唔可以落單。'} />
        ) : (
          <CheckoutSection ticket={ticket} event={event} />
        )}
      </main>
    </div>
  )
}

function Notice({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl bg-card py-16 text-center">
      <p className="text-sm text-muted-foreground">{text}</p>
      <Link href="/" className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">
        返回首頁
      </Link>
    </div>
  )
}
