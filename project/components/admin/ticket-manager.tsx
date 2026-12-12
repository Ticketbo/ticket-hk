'use client'

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ImageIcon,
  Loader2,
  MapPin,
  Minus,
  Music,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { VenueSelect } from './venue-select'
import {
  createTicket,
  deleteTicket,
  updateTicketPrice,
  updateTicketQuantity,
  updateTicketStatus,
  type ActionResult,
  type TicketActionResult,
} from '@/app/admin/actions'
import {
  CATEGORY_LABEL,
  EVENT_CATEGORIES,
  TICKET_STATUSES,
  TICKET_STATUS_LABEL,
  TICKET_TYPES,
  TICKET_TYPE_LABEL,
  cleanShowTitle,
  formatPrice,
  formatSession,
  normalizeShowTitle,
  toHKDateValue,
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

export function TicketManager({
  events,
  tickets,
  initialShowTitle,
  initialShowTick,
}: {
  events: ShowEvent[]
  tickets: Ticket[]
  initialShowTitle?: string
  initialShowTick?: number
}) {
  const [filterEventId, setFilterEventId] = useState<string>('all')

  // Deduplicate events by normalized title defensively in case legacy duplicates exist before SQL cleanup.
  const { uniqueEvents, eventById, ticketCountsByNorm, remainingByNorm } = useMemo(() => {
    const byNorm = new Map<string, ShowEvent>()
    const byId = new Map<string, ShowEvent>()
    for (const e of events) {
      byId.set(e.id, e)
      const norm = normalizeShowTitle(e.title)
      const existing = byNorm.get(norm)
      if (!existing || (!existing.poster_url && e.poster_url)) {
        byNorm.set(norm, e)
      }
    }
    const tCounts = new Map<string, number>()
    const rCounts = new Map<string, number>()
    for (const t of tickets) {
      const ev = byId.get(t.event_id)
      if (!ev) continue
      const norm = normalizeShowTitle(ev.title)
      tCounts.set(norm, (tCounts.get(norm) ?? 0) + 1)
      if (t.status === 'available') {
        rCounts.set(norm, (rCounts.get(norm) ?? 0) + Number(t.quantity || 0))
      }
    }
    return {
      uniqueEvents: [...byNorm.values()],
      eventById: byId,
      ticketCountsByNorm: tCounts,
      remainingByNorm: rCounts,
    }
  }, [events, tickets])

  const filteredTickets = useMemo(() => {
    const targetNorm =
      filterEventId === 'all' ? null : normalizeShowTitle(eventById.get(filterEventId)?.title ?? '')
    return tickets
      .filter((t) => {
        if (!targetNorm) return true
        const ev = eventById.get(t.event_id)
        return ev ? normalizeShowTitle(ev.title) === targetNorm : t.event_id === filterEventId
      })
      .sort((a, b) => a.session_date.localeCompare(b.session_date))
  }, [tickets, filterEventId, eventById])

  const totalAvailableQty = useMemo(
    () => filteredTickets.filter((t) => t.status === 'available').reduce((sum, t) => sum + Number(t.quantity || 0), 0),
    [filteredTickets],
  )

  return (
    <div className="flex flex-col gap-5">
      <UnifiedTicketForm
        events={uniqueEvents}
        allEvents={events}
        tickets={tickets}
        ticketCountsByNorm={ticketCountsByNorm}
        initialShowTitle={initialShowTitle}
        initialShowTick={initialShowTick}
        onTicketCreated={(eventId) => {
          if (filterEventId !== 'all' && filterEventId !== eventId) {
            setFilterEventId(eventId)
          }
        }}
      />

      <section aria-label="已上架門票列表" className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold">已上架門票</h2>
            <p className="text-xs text-muted-foreground">
              顯示 {filteredTickets.length} 組門票 · 現貨共剩餘 {totalAvailableQty} 張（可隨時喺下方更新張數或價錢）
            </p>
          </div>
          {uniqueEvents.length > 0 && (
            <div className="sm:w-64">
              <label htmlFor="tm-filter" className="sr-only">
                按演出篩選門票
              </label>
              <select
                id="tm-filter"
                value={filterEventId}
                onChange={(e) => setFilterEventId(e.target.value)}
                className={selectClass}
              >
                <option value="all">全部演出（{tickets.length} 組）</option>
                {uniqueEvents.map((e) => {
                  const norm = normalizeShowTitle(e.title)
                  const count = ticketCountsByNorm.get(norm) ?? 0
                  const rem = remainingByNorm.get(norm) ?? 0
                  return (
                    <option key={e.id} value={e.id}>
                      {e.title}（{count} 組 / 剩 {rem} 張）
                    </option>
                  )
                })}
              </select>
            </div>
          )}
        </div>

        {filteredTickets.length === 0 ? (
          <p className="rounded-2xl border border-border bg-card py-10 text-center text-sm text-muted-foreground">
            {filterEventId === 'all' ? '暫時未有任何門票，喺上面直接上架第一張飛啦！' : '呢個演出暫時未有門票。'}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {filteredTickets.map((t) => (
              <TicketRow
                key={t.id}
                ticket={t}
                eventTitle={filterEventId === 'all' ? eventById.get(t.event_id)?.title : undefined}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function UnifiedTicketForm({
  events,
  allEvents,
  tickets,
  ticketCountsByNorm,
  initialShowTitle,
  initialShowTick,
  onTicketCreated,
}: {
  events: ShowEvent[]
  allEvents: ShowEvent[]
  tickets: Ticket[]
  ticketCountsByNorm: Map<string, number>
  initialShowTitle?: string
  initialShowTick?: number
  onTicketCreated: (eventId: string) => void
}) {
  const [state, action, pending] = useActionState<TicketActionResult, FormData>(createTicket, { ok: false })
  const formRef = useRef<HTMLFormElement>(null)
  const comboRef = useRef<HTMLDivElement>(null)
  const lastSubmittedAtRef = useRef<number | null>(null)
  const onTicketCreatedRef = useRef(onTicketCreated)
  onTicketCreatedRef.current = onTicketCreated

  const [showTitle, setShowTitle] = useState(initialShowTitle ?? '')
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [sessionDay, setSessionDay] = useState('')
  const [posterPreview, setPosterPreview] = useState<string | null>(null)
  const [successNotice, setSuccessNotice] = useState<string | null>(null)
  const [newShowResetKey, setNewShowResetKey] = useState(0)

  // Allow jumping here from EventManager with a specific Show pre-selected.
  useEffect(() => {
    if (!initialShowTitle || !initialShowTick) return
    setShowTitle(initialShowTitle)
    setDropdownOpen(false)
    setPosterPreview(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [initialShowTitle, initialShowTick])

  const cleanedTitle = cleanShowTitle(showTitle)
  const normInput = normalizeShowTitle(showTitle)

  // Automatically match existing show by normalized title (case-insensitive & trimmed).
  const matchedEvent = useMemo(() => {
    if (!normInput) return null
    return events.find((e) => normalizeShowTitle(e.title) === normInput) ?? null
  }, [events, normInput])

  const isNewShow = cleanedTitle.length > 0 && !matchedEvent

  const filteredEvents = useMemo(() => {
    if (!normInput) return events
    return events.filter((e) =>
      [e.title, e.venue, e.artist].some((field) => (field ?? '').toLowerCase().includes(normInput)),
    )
  }, [events, normInput])

  // Existing session dates of the matched show for 1-tap date fill.
  const existingSessions = useMemo(() => {
    if (!matchedEvent) return []
    const matchedNorm = normalizeShowTitle(matchedEvent.title)
    const matchingIds = new Set(allEvents.filter((e) => normalizeShowTitle(e.title) === matchedNorm).map((e) => e.id))
    const seen = new Map<string, string>()
    for (const t of tickets) {
      if (!matchingIds.has(t.event_id)) continue
      const day = toHKDateValue(t.session_date)
      if (!seen.has(day)) seen.set(day, formatSession(t.session_date))
    }
    return [...seen.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [matchedEvent, allEvents, tickets])

  const formattedSelectedDate = useMemo(() => {
    if (!sessionDay) return ''
    const iso = `${sessionDay}T12:00:00+08:00`
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? '' : formatSession(iso)
  }, [sessionDay])

  // Close dropdown on outside click.
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (comboRef.current && !comboRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  // Clean up object URL on unmount / replacement.
  useEffect(() => {
    return () => {
      if (posterPreview) URL.revokeObjectURL(posterPreview)
    }
  }, [posterPreview])

  // Reset ticket-specific fields after successful submission and keep the show selected for rapid multi-listing.
  useEffect(() => {
    if (!state.ok || !state.submittedAt || state.submittedAt === lastSubmittedAtRef.current) return
    lastSubmittedAtRef.current = state.submittedAt

    if (state.eventTitle) setShowTitle(state.eventTitle)
    if (state.eventId) onTicketCreatedRef.current(state.eventId)

    const form = formRef.current
    if (form) {
      for (const name of ['section', 'seat_note', 'price', 'artist']) {
        const el = form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | null
        if (el) el.value = ''
      }
      const posterInput = form.elements.namedItem('poster') as HTMLInputElement | null
      if (posterInput) posterInput.value = ''
      ;(form.elements.namedItem('section') as HTMLInputElement | null)?.focus()
    }
    setPosterPreview(null)
    setNewShowResetKey((k) => k + 1)
    setSuccessNotice(
      state.createdNewShow
        ? `已建立新演出「${state.eventTitle}」並上架門票！可以繼續直接為呢個演出加飛。`
        : `門票已成功上架並自動歸類至「${state.eventTitle}」！可以繼續加飛。`,
    )
    const timer = setTimeout(() => setSuccessNotice(null), 4000)
    return () => clearTimeout(timer)
  }, [state.ok, state.submittedAt, state.eventId, state.eventTitle, state.createdNewShow])

  const selectExistingEvent = (ev: ShowEvent) => {
    setShowTitle(ev.title)
    setDropdownOpen(false)
    setPosterPreview(null)
    const matchingIds = new Set(
      allEvents.filter((e) => normalizeShowTitle(e.title) === normalizeShowTitle(ev.title)).map((e) => e.id),
    )
    const showTickets = tickets
      .filter((t) => matchingIds.has(t.event_id))
      .sort((a, b) => a.session_date.localeCompare(b.session_date))
    const last = showTickets.at(-1)
    if (last && !sessionDay) {
      setSessionDay(toHKDateValue(last.session_date))
    }
  }

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-base font-bold">一步上架門票</h2>
        <p className="text-xs text-muted-foreground">
          揀選現有演出或直接輸入新演出名稱；同名演出會自動歸類去同一張卡片，唔使重複上傳海報。
        </p>
      </div>

      <input type="hidden" name="event_id" value={matchedEvent?.id ?? ''} />

      {/* Step 1: Smart Show Name Combobox */}
      <div ref={comboRef} className="relative flex flex-col gap-2">
        <Label htmlFor="nt-show-title">演出名稱（Show Name）</Label>
        <div className="relative">
          <Input
            id="nt-show-title"
            name="show_title"
            required
            maxLength={200}
            autoComplete="off"
            value={showTitle}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => {
              setShowTitle(e.target.value)
              setDropdownOpen(true)
            }}
            placeholder="揀選現有演出，或直接輸入新演出名稱…"
            className="h-11 pr-16"
          />
          <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
            {showTitle && (
              <button
                type="button"
                aria-label="清除演出名稱"
                onClick={() => {
                  setShowTitle('')
                  setSessionDay('')
                  setDropdownOpen(true)
                }}
                className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
            <button
              type="button"
              aria-label="展開現有演出清單"
              onClick={() => setDropdownOpen((o) => !o)}
              className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ChevronDown className={cn('size-4 transition-transform', dropdownOpen && 'rotate-180')} />
            </button>
          </div>
        </div>

        {/* Dropdown menu */}
        {dropdownOpen && (filteredEvents.length > 0 || isNewShow) && (
          <div
            role="listbox"
            aria-label="演出建議清單"
            className="absolute top-full right-0 left-0 z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-border bg-popover p-1 shadow-lg"
          >
            {filteredEvents.map((ev) => {
              const norm = normalizeShowTitle(ev.title)
              const count = ticketCountsByNorm.get(norm) ?? 0
              const isExact = matchedEvent?.id === ev.id
              return (
                <button
                  key={ev.id}
                  type="button"
                  role="option"
                  aria-selected={isExact}
                  onClick={() => selectExistingEvent(ev)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted',
                    isExact && 'bg-success/10',
                  )}
                >
                  <div className="aspect-[3/4] w-8 shrink-0 overflow-hidden rounded bg-muted">
                    {ev.poster_url ? (
                      <img src={ev.poster_url} alt="" className="size-full object-cover" />
                    ) : (
                      <div className="flex size-full items-center justify-center text-muted-foreground">
                        <Music className="size-3.5" aria-hidden />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{ev.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[ev.venue || '未填場地', `${count} 組門票`].join(' · ')}
                    </p>
                  </div>
                  {isExact && <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />}
                </button>
              )
            })}
            {isNewShow && (
              <button
                type="button"
                onClick={() => {
                  setShowTitle(cleanedTitle)
                  setDropdownOpen(false)
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-primary hover:bg-muted"
              >
                <Sparkles className="size-4 shrink-0" aria-hidden />
                <span className="truncate">建立新演出：「{cleanedTitle}」</span>
              </button>
            )}
          </div>
        )}

        {/* Quick-pick recent shows when input is blank */}
        {!cleanedTitle && events.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-xs text-muted-foreground">快速揀選：</span>
            {events.slice(0, 6).map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => selectExistingEvent(ev)}
                className="max-w-48 truncate rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium hover:border-primary hover:bg-muted"
              >
                {ev.title}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Conditional Show Info: Existing Show Reuse Card */}
      {matchedEvent && (
        <div className="flex items-center gap-3 rounded-xl border border-success/30 bg-success/5 p-3">
          <div className="aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-lg bg-muted">
            {matchedEvent.poster_url ? (
              <img src={matchedEvent.poster_url} alt="" className="size-full object-cover" />
            ) : (
              <div className="flex size-full items-center justify-center text-muted-foreground">
                <Music className="size-5" aria-hidden />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 rounded-md bg-success px-2 py-0.5 text-[11px] font-semibold text-success-foreground">
              <CheckCircle2 className="size-3" aria-hidden />
              已歸類至現有演出
            </span>
            <p className="mt-1 truncate text-sm font-bold">{matchedEvent.title}</p>
            <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
              <MapPin className="size-3 shrink-0" aria-hidden />
              <span>{matchedEvent.venue || '未填場地'}</span>
              <span>·</span>
              <span>{CATEGORY_LABEL[matchedEvent.category]}</span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              自動沿用原本海報及場地，直接填寫下方日期、座位、張數同價錢即可。
            </p>
          </div>
        </div>
      )}

      {/* Conditional Show Info: New Show Setup Fields (HK Venue Dropdown + Poster Only) */}
      {isNewShow && (
        <div
          key={newShowResetKey}
          className="flex flex-col gap-3 rounded-xl border border-dashed border-primary/40 bg-muted/50 p-3.5"
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
              <Sparkles className="size-3" aria-hidden />
              新演出資料
            </span>
            <span className="text-xs text-muted-foreground">首次上架需揀選場地並上傳封面海報</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <VenueSelect id="nt-venue" name="venue" required label="演出場地" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nt-category">分類</Label>
              <select id="nt-category" name="category" defaultValue="concert" className={selectClass}>
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABEL[c]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nt-artist">歌手 / 單位（選填）</Label>
              <Input
                id="nt-artist"
                name="artist"
                maxLength={200}
                placeholder="例如：陳奕迅 / Coldplay"
                className="h-11 bg-background"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              封面海報（直式）<span className="text-destructive">*</span>
            </span>
            <label
              htmlFor="nt-poster"
              className="flex aspect-[3/4] w-40 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border-2 border-dashed border-border bg-background text-center text-xs text-muted-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              {posterPreview ? (
                <img src={posterPreview} alt="海報預覽" className="size-full object-cover" />
              ) : (
                <>
                  <ImageIcon className="size-6" aria-hidden />
                  <span className="font-medium text-foreground">撳此上傳海報</span>
                  <span className="text-[11px]">必填 · 最大 5MB</span>
                </>
              )}
              <input
                id="nt-poster"
                name="poster"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  setPosterPreview(file ? URL.createObjectURL(file) : null)
                }}
              />
            </label>
          </div>
        </div>
      )}

      {/* Step 2: Ticket Details (Date Picker Only + Free-Text Seat Details + Stock Quantity + Price) */}
      <div className="grid grid-cols-2 gap-3 border-t border-border pt-3">
        <div className="col-span-2 flex flex-col gap-2">
          <Label htmlFor="nt-date" className="flex items-center gap-1.5">
            <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
            演出日期（撳日曆揀日期）<span className="text-destructive">*</span>
          </Label>
          <Input
            id="nt-date"
            name="session_day"
            type="date"
            required
            value={sessionDay}
            onChange={(e) => setSessionDay(e.target.value)}
            className="h-11"
          />
          {formattedSelectedDate && (
            <p className="text-xs font-medium text-success">已選日期：{formattedSelectedDate}</p>
          )}
          {existingSessions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">沿用現有場次日期：</span>
              {existingSessions.map(([day, label]) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSessionDay(day)}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                    sessionDay === day
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-muted/60 hover:bg-muted',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Free-text seat section + unrestricted seat details */}
        <div className="col-span-2 flex flex-col gap-2">
          <Label htmlFor="nt-section">
            區域 / 票面價 <span className="text-destructive">*</span>
          </Label>
          <Input
            id="nt-section"
            name="section"
            required
            maxLength={500}
            placeholder="例如：紅閘 48段 / $1280 區 / VIP 企位 / A區"
            className="h-11"
          />
        </div>

        <div className="col-span-2 flex flex-col gap-2">
          <Label htmlFor="nt-note">文字版座位詳情（自由輸入，冇格式限制）</Label>
          <Textarea
            id="nt-note"
            name="seat_note"
            rows={3}
            maxLength={2000}
            placeholder="任由自由輸入：例如 紅閘 48段 第 5 行 12-13 號位、連位、前排無遮擋、近延伸台…"
          />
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
          <Label htmlFor="nt-qty">
            庫存張數 <span className="text-destructive">*</span>
          </Label>
          <Input
            id="nt-qty"
            name="quantity"
            type="number"
            inputMode="numeric"
            min={1}
            max={999}
            step={1}
            defaultValue={2}
            required
            placeholder="例如：12"
            className="h-11"
          />
        </div>

        <div className="col-span-2 flex flex-col gap-2">
          <Label htmlFor="nt-price">
            單張價錢 (HK$) <span className="text-destructive">*</span>
          </Label>
          <Input
            id="nt-price"
            name="price"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            required
            placeholder="例如：1580"
            className="h-11"
          />
          <p className="text-xs text-muted-foreground">客人購買時可自由揀選購買 1 張至庫存上限，系統會自動扣減剩餘張數。</p>
        </div>
      </div>

      {state.error && (
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
          {state.error}
        </p>
      )}

      {successNotice && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-success/10 p-3 text-sm font-medium text-success">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          {successNotice}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />}
        <span className="truncate">
          {pending
            ? '上架中…'
            : isNewShow
              ? '建立新演出並上架門票'
              : matchedEvent
                ? `上架門票至「${matchedEvent.title}」`
                : '上架門票'}
        </span>
      </button>
    </form>
  )
}

function TicketRow({ ticket, eventTitle }: { ticket: Ticket; eventTitle?: string }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [price, setPrice] = useState(String(Number(ticket.price)))
  const [qty, setQty] = useState(String(ticket.quantity))

  useEffect(() => {
    setPrice(String(Number(ticket.price)))
  }, [ticket.price])

  useEffect(() => {
    setQty(String(ticket.quantity))
  }, [ticket.quantity])

  const run = (fn: () => Promise<ActionResult>) =>
    startTransition(async () => {
      const res = await fn()
      setError(res.ok ? '' : res.error ?? '操作失敗')
    })

  const parsedQty = Number(qty)
  const stepQty = (delta: number) => {
    const next = Math.max(0, Math.min(999, (Number.isFinite(parsedQty) ? parsedQty : ticket.quantity) + delta))
    setQty(String(next))
  }

  return (
    <li className={cn('flex flex-col gap-3 rounded-2xl border border-border bg-card p-4', isPending && 'opacity-60')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {eventTitle && (
            <p className="mb-1 inline-block max-w-full truncate rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">
              {eventTitle}
            </p>
          )}
          <p className="font-semibold">{ticket.section}</p>
          <p className="text-xs text-muted-foreground">{formatSession(ticket.session_date)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {[TICKET_TYPE_LABEL[ticket.ticket_type], `現存 ${ticket.quantity} 張`, formatPrice(ticket.price) + '/張'].join(' · ')}
          </p>
          {ticket.seat_note && (
            <p className="mt-1.5 rounded-lg bg-muted/70 px-2.5 py-1.5 text-xs whitespace-pre-line text-foreground">
              {ticket.seat_note}
            </p>
          )}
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

      {/* Inline Stock Quantity Update */}
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          run(() => updateTicketQuantity(ticket.id, qty))
        }}
      >
        <label htmlFor={`qty-${ticket.id}`} className="w-16 shrink-0 text-sm text-muted-foreground">
          剩餘張數
        </label>
        <div className="flex flex-1 items-center gap-1">
          <button
            type="button"
            aria-label="減少張數"
            disabled={isPending || parsedQty <= 0}
            onClick={() => stepQty(-1)}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:opacity-40"
          >
            <Minus className="size-3.5" />
          </button>
          <Input
            id={`qty-${ticket.id}`}
            type="number"
            inputMode="numeric"
            min={0}
            max={999}
            step={1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="h-9 text-center font-semibold"
          />
          <button
            type="button"
            aria-label="增加張數"
            disabled={isPending || parsedQty >= 999}
            onClick={() => stepQty(1)}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:opacity-40"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
        <button
          type="submit"
          disabled={isPending || (Number(qty) === ticket.quantity && (ticket.status !== 'sold' || Number(qty) === 0))}
          className="h-9 shrink-0 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
        >
          更新張數
        </button>
      </form>

      {/* Inline Price Update */}
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          run(() => updateTicketPrice(ticket.id, price))
        }}
      >
        <label htmlFor={`price-${ticket.id}`} className="w-16 shrink-0 text-sm text-muted-foreground">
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
          更新價錢
        </button>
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
              className={cn(
                'h-9 rounded-lg text-sm font-medium transition-colors',
                active ? STATUS_STYLE[s] : 'text-muted-foreground hover:bg-background',
              )}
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
