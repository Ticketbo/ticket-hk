'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowDownUp, CalendarDays, Smartphone, Tag, TicketIcon } from 'lucide-react'
import { OfferModal } from './offer-modal'
import {
  TICKET_STATUS_LABEL,
  TICKET_TYPE_LABEL,
  formatPrice,
  formatSession,
  formatSessionDay,
  sessionDayKey,
  type Ticket,
} from '@/lib/shop'
import { cn } from '@/lib/utils'

type Sort = 'price_asc' | 'price_desc' | 'session'

const SORT_LABELS: Record<Sort, string> = {
  price_asc: '價錢由低至高',
  price_desc: '價錢由高至低',
  session: '按場次日期排序',
}

export function TicketList({ tickets, eventTitle = '' }: { tickets: Ticket[]; eventTitle?: string }) {
  const [day, setDay] = useState<string>('all')
  const [sort, setSort] = useState<Sort>('price_asc')
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false)
  const [offerTicket, setOfferTicket] = useState<Ticket | null>(null)

  const days = useMemo(() => {
    const map = new Map<
      string,
      {
        label: string
        remainingQty: number
        minPrice: number | null
      }
    >()
    for (const t of tickets) {
      const key = sessionDayKey(t.session_date)
      const current = map.get(key) ?? {
        label: formatSessionDay(t.session_date),
        remainingQty: 0,
        minPrice: null,
      }
      if (t.status === 'available') {
        current.remainingQty += Number(t.quantity || 0)
        const p = Number(t.price)
        if (current.minPrice === null || p < current.minPrice) {
          current.minPrice = p
        }
      }
      map.set(key, current)
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [tickets])

  const hasUnavailable = useMemo(() => tickets.some((t) => t.status !== 'available'), [tickets])

  const totalRemainingAll = useMemo(
    () => tickets.filter((t) => t.status === 'available').reduce((sum, t) => sum + Number(t.quantity || 0), 0),
    [tickets],
  )

  const visible = useMemo(() => {
    const rank = { available: 0, reserved: 1, sold: 2 }
    return tickets
      .filter((t) => (day === 'all' || sessionDayKey(t.session_date) === day) && (!onlyAvailable || t.status === 'available'))
      .sort((a, b) => {
        if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status]
        if (sort === 'price_asc') return Number(a.price) - Number(b.price)
        if (sort === 'price_desc') return Number(b.price) - Number(a.price)
        return a.session_date.localeCompare(b.session_date)
      })
  }, [tickets, day, sort, onlyAvailable])

  const visibleAvailableListings = visible.filter((t) => t.status === 'available')
  const visibleRemainingQty = visibleAvailableListings.reduce((sum, t) => sum + Number(t.quantity || 0), 0)

  const cycleSort = () => {
    setSort((prev) => (prev === 'price_asc' ? 'price_desc' : prev === 'price_desc' ? 'session' : 'price_asc'))
  }

  return (
    <section aria-labelledby="tickets-heading" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="tickets-heading" className="text-base font-bold">
          場次與門票列表
        </h2>
        <span className="text-sm text-muted-foreground">
          剩餘 <strong className="font-semibold text-foreground">{visibleRemainingQty}</strong> 張（{visibleAvailableListings.length} 組現貨）
        </span>
      </div>

      {tickets.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-3.5 shadow-sm shadow-indigo-950/5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <CalendarDays className="size-3.5" aria-hidden />
              按日期篩選場次
            </span>
            <span className="text-xs text-muted-foreground">{days.length} 個場次日期</span>
          </div>

          <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-0.5" role="radiogroup" aria-label="選擇場次日期">
            <DayChip
              active={day === 'all'}
              onClick={() => setDay('all')}
              label="全部場次"
              sublabel={`剩 ${totalRemainingAll} 張`}
            />
            {days.map(([key, info]) => (
              <DayChip
                key={key}
                active={day === key}
                onClick={() => setDay(key)}
                label={info.label}
                sublabel={
                  info.remainingQty > 0 && info.minPrice !== null
                    ? `${formatPrice(info.minPrice)} 起 · 剩 ${info.remainingQty} 張`
                    : '已售罄'
                }
                soldOut={info.remainingQty === 0}
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2">
            <button
              type="button"
              onClick={cycleSort}
              className="flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-sm font-medium text-foreground hover:bg-muted"
            >
              <ArrowDownUp className="size-4" aria-hidden />
              {SORT_LABELS[sort]}
              <span className="sr-only">（撳此切換排序）</span>
            </button>

            {hasUnavailable && (
              <button
                type="button"
                role="switch"
                aria-checked={onlyAvailable}
                onClick={() => setOnlyAvailable((v) => !v)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                  onlyAvailable
                    ? 'border-success bg-success/10 text-success'
                    : 'border-border bg-background text-muted-foreground hover:bg-muted',
                )}
              >
                {onlyAvailable ? '✓ 只顯示現貨' : '只睇現貨'}
              </button>
            )}
          </div>
        </div>
      )}

      {visible.length === 0 ? (
        <p className="rounded-2xl bg-card p-8 text-center text-sm text-muted-foreground">
          {onlyAvailable ? '呢個場次暫時冇現貨門票，可以試吓揀其他場次日期。' : '暫時未有門票放售。'}
        </p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {visible.map((t) => (
            <TicketCard key={t.id} ticket={t} onMakeOffer={() => setOfferTicket(t)} />
          ))}
        </ul>
      )}

      {offerTicket && (
        <OfferModal ticket={offerTicket} eventTitle={eventTitle} onClose={() => setOfferTicket(null)} />
      )}
    </section>
  )
}

function DayChip({
  active,
  onClick,
  label,
  sublabel,
  soldOut = false,
}: {
  active: boolean
  onClick: () => void
  label: string
  sublabel?: string
  soldOut?: boolean
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        'flex shrink-0 flex-col items-start rounded-xl border px-3.5 py-2 text-left transition-colors',
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-background hover:bg-muted',
        soldOut && !active && 'opacity-65',
      )}
    >
      <span className="text-sm leading-tight font-semibold whitespace-nowrap">{label}</span>
      {sublabel && (
        <span
          className={cn(
            'mt-0.5 text-[11px] leading-tight whitespace-nowrap',
            active ? 'text-primary-foreground/80' : 'text-muted-foreground',
          )}
        >
          {sublabel}
        </span>
      )}
    </button>
  )
}

function TicketCard({ ticket, onMakeOffer }: { ticket: Ticket; onMakeOffer: () => void }) {
  const available = ticket.status === 'available'
  const TypeIcon = ticket.ticket_type === 'electronic' ? Smartphone : TicketIcon

  return (
    <li className={cn('flex flex-col gap-3 rounded-2xl border border-border bg-card p-4', !available && 'opacity-60')}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-lg leading-tight font-bold">{ticket.section}</p>
          <p className="text-xs text-muted-foreground">{formatSession(ticket.session_date)}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg leading-tight font-bold">{formatPrice(ticket.price)}</p>
          <p className="text-xs text-muted-foreground">每張</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={cn(
            'rounded-md px-2 py-0.5 text-xs font-semibold',
            available ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground',
          )}
        >
          {available ? `剩餘 ${ticket.quantity} 張` : `${ticket.quantity} 張`}
        </span>
        <span className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-xs font-medium">
          <TypeIcon className="size-3" aria-hidden />
          {TICKET_TYPE_LABEL[ticket.ticket_type]}
        </span>
      </div>

      {ticket.seat_note && (
        <div className="rounded-xl bg-muted/70 px-3 py-2 text-sm leading-relaxed whitespace-pre-line text-foreground">
          {ticket.seat_note}
        </div>
      )}

      {available ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            href={`/checkout?ticketId=${ticket.id}`}
            className="flex h-12 flex-[2] items-center justify-between rounded-xl bg-success px-4 text-base font-bold text-success-foreground transition-opacity hover:opacity-90"
          >
            <span>{ticket.quantity > 1 ? '揀選張數及落單' : '立即落單'}</span>
            <span className="text-sm font-semibold">
              {ticket.quantity > 1 ? `每張 ${formatPrice(ticket.price)}` : formatPrice(ticket.price)}
            </span>
          </Link>
          <button
            type="button"
            onClick={onMakeOffer}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary/5 px-4 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 sm:h-12 sm:flex-1"
          >
            <Tag className="size-4" aria-hidden />
            向店主出價
          </button>
        </div>
      ) : (
        <span
          aria-disabled="true"
          className={cn(
            'flex h-12 items-center justify-center rounded-xl text-base font-bold',
            ticket.status === 'reserved' ? 'bg-warning/15 text-warning-foreground' : 'bg-muted text-muted-foreground',
          )}
        >
          {TICKET_STATUS_LABEL[ticket.status]}
        </span>
      )}
    </li>
  )
}
