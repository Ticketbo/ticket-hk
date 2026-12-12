'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowDownUp, Smartphone, TicketIcon } from 'lucide-react'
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

type Sort = 'price' | 'session'

export function TicketList({ tickets }: { tickets: Ticket[] }) {
  const [day, setDay] = useState<string>('all')
  const [sort, setSort] = useState<Sort>('price')

  const days = useMemo(() => {
    const seen = new Map<string, string>()
    for (const t of tickets) {
      const key = sessionDayKey(t.session_date)
      if (!seen.has(key)) seen.set(key, formatSessionDay(t.session_date))
    }
    return [...seen.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [tickets])

  const visible = useMemo(() => {
    const rank = { available: 0, reserved: 1, sold: 2 }
    return tickets
      .filter((t) => day === 'all' || sessionDayKey(t.session_date) === day)
      .sort((a, b) => {
        if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status]
        return sort === 'price'
          ? Number(a.price) - Number(b.price)
          : a.session_date.localeCompare(b.session_date)
      })
  }, [tickets, day, sort])

  const availableCount = tickets.filter((t) => t.status === 'available').length

  return (
    <section aria-labelledby="tickets-heading" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="tickets-heading" className="text-base font-bold">
          門票列表
        </h2>
        <span className="text-sm text-muted-foreground">{availableCount} 組現貨</span>
      </div>

      {tickets.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl bg-card p-3">
          <span className="text-xs font-semibold text-muted-foreground">選擇場次日期</span>
          <div className="-mx-3 flex gap-2 overflow-x-auto px-3" role="radiogroup" aria-label="選擇場次日期">
            <DayChip active={day === 'all'} onClick={() => setDay('all')} label="全部場次" />
            {days.map(([key, label]) => (
              <DayChip key={key} active={day === key} onClick={() => setDay(key)} label={label} />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setSort(sort === 'price' ? 'session' : 'price')}
            className="flex items-center gap-1.5 self-start rounded-lg px-1 py-1 text-sm font-medium text-foreground hover:underline"
          >
            <ArrowDownUp className="size-4" aria-hidden />
            {sort === 'price' ? '按價錢由低至高' : '按場次日期排序'}
            <span className="sr-only">（撳此切換排序）</span>
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        <p className="rounded-2xl bg-card p-8 text-center text-sm text-muted-foreground">暫時未有門票放售。</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((t) => (
            <TicketCard key={t.id} ticket={t} />
          ))}
        </ul>
      )}
    </section>
  )
}

function DayChip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        'h-9 shrink-0 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors',
        active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:bg-muted',
      )}
    >
      {label}
    </button>
  )
}

function TicketCard({ ticket }: { ticket: Ticket }) {
  const available = ticket.status === 'available'
  const TypeIcon = ticket.ticket_type === 'electronic' ? Smartphone : TicketIcon
  const total = Number(ticket.price) * ticket.quantity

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
        <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold">{ticket.quantity} 張</span>
        {ticket.seat_note && (
          <span className="rounded-md bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">{ticket.seat_note}</span>
        )}
        <span className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-xs font-medium">
          <TypeIcon className="size-3" aria-hidden />
          {TICKET_TYPE_LABEL[ticket.ticket_type]}
        </span>
      </div>

      {available ? (
        <Link
          href={`/checkout?ticketId=${ticket.id}`}
          className="flex h-12 items-center justify-between rounded-xl bg-success px-4 text-base font-bold text-success-foreground transition-opacity hover:opacity-90"
        >
          <span>立即購買</span>
          <span className="text-sm font-semibold">
            共 {formatPrice(total)}
          </span>
        </Link>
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
