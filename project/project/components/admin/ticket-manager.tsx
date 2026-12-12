'use client'

import { useActionState, useEffect, useRef, useState, useTransition } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createTicket, deleteTicket, updateTicketPrice, updateTicketStatus, type ActionResult } from '@/app/admin/actions'
import {
  TICKET_STATUSES,
  TICKET_STATUS_LABEL,
  TICKET_TYPES,
  TICKET_TYPE_LABEL,
  formatPrice,
  formatSession,
  toHKInputValue,
  type ShowEvent,
  type Ticket,
  type TicketStatus,
} from '@/lib/shop'
import { cn } from '@/lib/utils'

const STATUS_STYLE: Record<TicketStatus, string> = {
  available: 'bg-success text-success-foreground',
  reserved: 'bg-warning text-warning-foreground',
  sold: 'bg-muted-foreground text-background',
}

const selectClass =
  'h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

export function TicketManager({ events, tickets }: { events: ShowEvent[]; tickets: Ticket[] }) {
  const [eventId, setEventId] = useState(events[0]?.id ?? '')

  if (events.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">請先喺「演出管理」新增演出，先可以上架門票。</p>
  }

  const list = tickets.filter((t) => t.event_id === eventId).sort((a, b) => a.session_date.localeCompare(b.session_date))
  const lastTicket = list.at(-1)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="tm-event">揀選演出</Label>
        <select id="tm-event" value={eventId} onChange={(e) => setEventId(e.target.value)} className={selectClass}>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </select>
      </div>

      <NewTicketForm key={eventId} eventId={eventId} defaultSession={lastTicket ? toHKInputValue(lastTicket.session_date) : ''} />

      {list.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">呢個演出未有門票。</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((t) => (
            <TicketRow key={t.id} ticket={t} />
          ))}
        </ul>
      )}
    </div>
  )
}

function NewTicketForm({ eventId, defaultSession }: { eventId: string; defaultSession: string }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(createTicket, { ok: false })
  const formRef = useRef<HTMLFormElement>(null)
  const [justAdded, setJustAdded] = useState(false)

  useEffect(() => {
    if (!state.ok) return
    const form = formRef.current
    if (form) {
      for (const name of ['section', 'seat_note', 'price']) {
        const el = form.elements.namedItem(name) as HTMLInputElement | null
        if (el) el.value = ''
      }
      ;(form.elements.namedItem('section') as HTMLInputElement | null)?.focus()
    }
    setJustAdded(true)
    const t = setTimeout(() => setJustAdded(false), 2000)
    return () => clearTimeout(t)
  }, [state])

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="font-semibold">快速新增門票</h2>
      <input type="hidden" name="event_id" value={eventId} />
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 flex flex-col gap-2">
          <Label htmlFor="nt-session">場次日期時間（香港時間）</Label>
          <Input id="nt-session" name="session_date" type="datetime-local" required defaultValue={defaultSession} className="h-11" />
        </div>
        <div className="col-span-2 flex flex-col gap-2">
          <Label htmlFor="nt-section">區域 / 票價等級</Label>
          <Input id="nt-section" name="section" required maxLength={100} placeholder="例如：紅閘 48段 / $1280區" className="h-11" />
        </div>
        <div className="col-span-2 flex flex-col gap-2">
          <Label htmlFor="nt-note">座位備註</Label>
          <Input id="nt-note" name="seat_note" maxLength={100} placeholder="例如：2張連位 / 前排 / 單數行" className="h-11" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="nt-type">門票類型</Label>
          <select id="nt-type" name="ticket_type" defaultValue="physical" className={selectClass}>
            {TICKET_TYPES.map((t) => (
              <option key={t} value={t}>
                {TICKET_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="nt-qty">張數</Label>
          <Input id="nt-qty" name="quantity" type="number" inputMode="numeric" min={1} max={20} step={1} defaultValue={2} required className="h-11" />
        </div>
        <div className="col-span-2 flex flex-col gap-2">
          <Label htmlFor="nt-price">單張價錢 (HK$)</Label>
          <Input id="nt-price" name="price" type="number" inputMode="decimal" min={0} step="0.01" required className="h-11" />
        </div>
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />}
        {justAdded ? '已新增！可以繼續加' : '新增門票'}
      </button>
    </form>
  )
}

function TicketRow({ ticket }: { ticket: Ticket }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [price, setPrice] = useState(String(Number(ticket.price)))

  const run = (fn: () => Promise<ActionResult>) =>
    startTransition(async () => {
      const res = await fn()
      setError(res.ok ? '' : res.error ?? '操作失敗')
    })

  return (
    <li className={cn('flex flex-col gap-3 rounded-2xl border border-border bg-card p-4', isPending && 'opacity-60')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{ticket.section}</p>
          <p className="text-xs text-muted-foreground">{formatSession(ticket.session_date)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {[TICKET_TYPE_LABEL[ticket.ticket_type], `${ticket.quantity} 張`, ticket.seat_note].filter(Boolean).join(' · ')}
          </p>
        </div>
        <button
          type="button"
          aria-label="刪除門票"
          disabled={isPending}
          onClick={() => confirm('確定刪除呢組門票？') && run(() => deleteTicket(ticket.id))}
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10"
        >
          <Trash2 className="size-4" />
        </button>
      </div>

      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          run(() => updateTicketPrice(ticket.id, price))
        }}
      >
        <label htmlFor={`price-${ticket.id}`} className="shrink-0 text-sm text-muted-foreground">
          單張 HK$
        </label>
        <Input
          id={`price-${ticket.id}`}
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="h-9"
        />
        <button
          type="submit"
          disabled={isPending || Number(price) === Number(ticket.price)}
          className="h-9 shrink-0 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
        >
          更新
        </button>
        <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">共 {formatPrice(Number(ticket.price) * ticket.quantity)}</span>
      </form>

      <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1" role="radiogroup" aria-label="門票狀態">
        {TICKET_STATUSES.map((s) => {
          const active = ticket.status === s
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={active || isPending}
              onClick={() => run(() => updateTicketStatus(ticket.id, s))}
              className={cn('h-9 rounded-lg text-sm font-medium transition-colors', active ? STATUS_STYLE[s] : 'text-muted-foreground hover:bg-background')}
            >
              {TICKET_STATUS_LABEL[s]}
            </button>
          )
        })}
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </li>
  )
}
