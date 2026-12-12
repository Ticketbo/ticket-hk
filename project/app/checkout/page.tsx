import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowLeft } from 'lucide-react'
import { CheckoutForm } from '@/components/checkout/checkout-form'
import { getPublicClient } from '@/lib/supabase/public'
import { SHOP_NAME, TICKET_TYPE_LABEL, UUID_RE, formatPrice, formatSession, type ShowEvent, type Ticket } from '@/lib/shop'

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
  const total = ticket ? Number(ticket.price) * ticket.quantity : 0

  return (
    <div className="min-h-dvh bg-muted">
      <header className="sticky top-0 z-20 flex items-center gap-2 bg-primary px-2 py-2 text-primary-foreground">
        <Link
          href={event ? `/event/${event.id}` : '/'}
          className="flex size-10 items-center justify-center rounded-full hover:bg-primary-foreground/10"
          aria-label="返回"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="text-base font-semibold">結帳</h1>
      </header>

      <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-5">
        {!ticket || !event ? (
          <Notice text="搵唔到呢組門票。" />
        ) : ticket.status !== 'available' ? (
          <Notice text={ticket.status === 'sold' ? '呢組門票已售出。' : '呢組門票而家 Hold 緊，暫時唔可以落單。'} />
        ) : (
          <>
            <section aria-label="訂單摘要" className="flex flex-col gap-3 rounded-2xl bg-card p-4">
              <div className="flex gap-3">
                <div className="aspect-[3/4] w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {event.poster_url && <img src={event.poster_url} alt="" className="size-full object-cover" />}
                </div>
                <div className="min-w-0">
                  <p className="line-clamp-2 font-bold">{event.title}</p>
                  {event.venue && <p className="text-sm text-muted-foreground">{event.venue}</p>}
                </div>
              </div>
              <dl className="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1.5 border-t border-border pt-3 text-sm">
                <dt className="text-muted-foreground">場次</dt>
                <dd className="font-medium">{formatSession(ticket.session_date)}</dd>
                <dt className="text-muted-foreground">區域</dt>
                <dd className="font-medium">{ticket.section}</dd>
                {ticket.seat_note && (
                  <>
                    <dt className="text-muted-foreground">座位詳情</dt>
                    <dd className="whitespace-pre-line font-medium">{ticket.seat_note}</dd>
                  </>
                )}
                <dt className="text-muted-foreground">類型</dt>
                <dd className="font-medium">{TICKET_TYPE_LABEL[ticket.ticket_type]}</dd>
                <dt className="text-muted-foreground">張數</dt>
                <dd className="font-medium">
                  {ticket.quantity} 張 × {formatPrice(ticket.price)}
                </dd>
              </dl>
              <div className="flex items-baseline justify-between border-t border-border pt-3">
                <span className="text-sm font-semibold">總金額</span>
                <span className="text-xl font-bold">{formatPrice(total)}</span>
              </div>
            </section>
            <div className="rounded-2xl bg-card p-4">
              <CheckoutForm ticketId={ticket.id} total={total} />
            </div>
          </>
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
