'use client'

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Copy,
  ImageIcon,
  Layers,
  Loader2,
  MapPin,
  Minus,
  Music,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { VenueSelect } from './venue-select'
import {
  batchUpdateTickets,
  createTicketsBatch,
  deleteTicket,
  type BatchTicketUpdate,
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
  getVenueSeatChips,
  normalizeShowTitle,
  sessionDayKey,
  toHKDateValue,
  type ShowEvent,
  type Ticket,
  type TicketStatus,
  type TicketType,
} from '@/lib/shop'
import { cn } from '@/lib/utils'

const STATUS_STYLE: Record<TicketStatus, string> = {
  available: 'bg-success text-success-foreground',
  reserved: 'bg-warning text-warning-foreground',
  sold: 'bg-muted-foreground text-background',
}

const selectClass =
  'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

type DraftRow = {
  key: string
  session_day: string
  section: string
  seat_note: string
  ticket_type: TicketType
  quantity: string
  price: string
}

let draftSeq = 1
function createDraftRow(seed?: Partial<Omit<DraftRow, 'key'>>, fixedKey?: string): DraftRow {
  return {
    key: fixedKey ?? `draft-${draftSeq++}`,
    session_day: seed?.session_day ?? '',
    section: seed?.section ?? '',
    seat_note: seed?.seat_note ?? '',
    ticket_type: seed?.ticket_type ?? 'physical',
    quantity: seed?.quantity ?? '2',
    price: seed?.price ?? '',
  }
}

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
  const [showTitle, setShowTitle] = useState(initialShowTitle ?? '')
  const [viewScope, setViewScope] = useState<'auto' | 'all'>('auto')

  useEffect(() => {
    if (!initialShowTitle || !initialShowTick) return
    setShowTitle(initialShowTitle)
    setViewScope('auto')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [initialShowTitle, initialShowTick])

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

  const normInput = normalizeShowTitle(showTitle)
  const matchedEvent = useMemo(() => {
    if (!normInput) return null
    return uniqueEvents.find((e) => normalizeShowTitle(e.title) === normInput) ?? null
  }, [uniqueEvents, normInput])

  // Auto-focus inventory table on the active Show when one is selected, unless user opts to view all.
  const focusedEvent = viewScope === 'auto' ? matchedEvent : null

  const filteredTickets = useMemo(() => {
    const targetNorm = focusedEvent ? normalizeShowTitle(focusedEvent.title) : null
    return tickets
      .filter((t) => {
        if (!targetNorm) return true
        const ev = eventById.get(t.event_id)
        return ev ? normalizeShowTitle(ev.title) === targetNorm : t.event_id === focusedEvent?.id
      })
      .sort((a, b) => a.session_date.localeCompare(b.session_date) || a.section.localeCompare(b.section))
  }, [tickets, focusedEvent, eventById])

  return (
    <div className="flex flex-col gap-6 pb-20">
      <BatchTicketForm
        showTitle={showTitle}
        onShowTitleChange={(val) => {
          setShowTitle(val)
          setViewScope('auto')
        }}
        matchedEvent={matchedEvent}
        events={uniqueEvents}
        allEvents={events}
        tickets={tickets}
        ticketCountsByNorm={ticketCountsByNorm}
        remainingByNorm={remainingByNorm}
      />

      <GroupedInventoryEditor
        tickets={filteredTickets}
        totalTicketsCount={tickets.length}
        focusedEvent={focusedEvent}
        hasMatchedEvent={!!matchedEvent}
        viewScope={viewScope}
        onToggleScope={() => setViewScope((s) => (s === 'auto' ? 'all' : 'auto'))}
        uniqueEvents={uniqueEvents}
        eventById={eventById}
        ticketCountsByNorm={ticketCountsByNorm}
        remainingByNorm={remainingByNorm}
        onSelectShow={(title) => {
          setShowTitle(title)
          setViewScope('auto')
        }}
      />
    </div>
  )
}

function BatchTicketForm({
  showTitle,
  onShowTitleChange,
  matchedEvent,
  events,
  allEvents,
  tickets,
  ticketCountsByNorm,
  remainingByNorm,
}: {
  showTitle: string
  onShowTitleChange: (title: string) => void
  matchedEvent: ShowEvent | null
  events: ShowEvent[]
  allEvents: ShowEvent[]
  tickets: Ticket[]
  ticketCountsByNorm: Map<string, number>
  remainingByNorm: Map<string, number>
}) {
  const [state, action, pending] = useActionState<TicketActionResult, FormData>(createTicketsBatch, { ok: false })
  const formRef = useRef<HTMLFormElement>(null)
  const comboRef = useRef<HTMLDivElement>(null)
  const lastSubmittedAtRef = useRef<number | null>(null)
  const onShowTitleChangeRef = useRef(onShowTitleChange)
  onShowTitleChangeRef.current = onShowTitleChange

  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [posterPreview, setPosterPreview] = useState<string | null>(null)
  const [newShowVenue, setNewShowVenue] = useState('')
  const [newShowResetKey, setNewShowResetKey] = useState(0)
  const [successNotice, setSuccessNotice] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<DraftRow[]>(() => [createDraftRow(undefined, 'draft-initial')])

  const cleanedTitle = cleanShowTitle(showTitle)
  const normInput = normalizeShowTitle(showTitle)
  const isNewShow = cleanedTitle.length > 0 && !matchedEvent

  const activeVenue = matchedEvent?.venue || newShowVenue
  const seatChips = useMemo(() => getVenueSeatChips(activeVenue), [activeVenue])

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

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (comboRef.current && !comboRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  useEffect(() => {
    return () => {
      if (posterPreview) URL.revokeObjectURL(posterPreview)
    }
  }, [posterPreview])

  useEffect(() => {
    if (!state.ok || !state.submittedAt || state.submittedAt === lastSubmittedAtRef.current) return
    lastSubmittedAtRef.current = state.submittedAt

    if (state.eventTitle) onShowTitleChangeRef.current(state.eventTitle)

    const form = formRef.current
    if (form) {
      const artistInput = form.elements.namedItem('artist') as HTMLInputElement | null
      if (artistInput) artistInput.value = ''
      const posterInput = form.elements.namedItem('poster') as HTMLInputElement | null
      if (posterInput) posterInput.value = ''
    }
    setPosterPreview(null)
    setNewShowVenue('')
    setNewShowResetKey((k) => k + 1)
    setDrafts((prev) => [createDraftRow({ session_day: prev.at(-1)?.session_day ?? '' })])
    const count = state.addedCount ?? 1
    setSuccessNotice(
      state.createdNewShow
        ? `已建立新演出「${state.eventTitle}」並一次過上架 ${count} 組門票！`
        : `已一次過上架 ${count} 組門票至「${state.eventTitle}」！下方列表已即時同步。`,
    )
    const timer = setTimeout(() => setSuccessNotice(null), 5000)
    return () => clearTimeout(timer)
  }, [state.ok, state.submittedAt, state.eventTitle, state.createdNewShow, state.addedCount])

  const selectExistingEvent = (ev: ShowEvent) => {
    onShowTitleChange(ev.title)
    setDropdownOpen(false)
    setPosterPreview(null)
    setNewShowVenue('')
    const matchingIds = new Set(
      allEvents.filter((e) => normalizeShowTitle(e.title) === normalizeShowTitle(ev.title)).map((e) => e.id),
    )
    const showTickets = tickets
      .filter((t) => matchingIds.has(t.event_id))
      .sort((a, b) => a.session_date.localeCompare(b.session_date))
    const last = showTickets.at(-1)
    if (last) {
      const lastDay = toHKDateValue(last.session_date)
      setDrafts((prev) =>
        prev.length === 1 && !prev[0].session_day ? [{ ...prev[0], session_day: lastDay }] : prev,
      )
    }
  }

  const updateDraft = (key: string, patch: Partial<DraftRow>) => {
    setDrafts((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  const appendChipToSection = (key: string, chip: string) => {
    setDrafts((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row
        const cur = row.section
        const spacer = cur.length > 0 && !cur.endsWith(' ') ? ' ' : ''
        return { ...row, section: `${cur}${spacer}${chip}` }
      }),
    )
  }

  const addNewRow = () => {
    const last = drafts.at(-1)
    setDrafts((prev) => [
      ...prev,
      createDraftRow({
        session_day: last?.session_day ?? '',
        ticket_type: last?.ticket_type ?? 'physical',
      }),
    ])
  }

  const duplicateRow = (source: DraftRow, insertAfterIndex?: number) => {
    const copy = createDraftRow({
      session_day: source.session_day,
      section: source.section,
      seat_note: source.seat_note,
      ticket_type: source.ticket_type,
      quantity: source.quantity,
      price: source.price,
    })
    setDrafts((prev) => {
      if (insertAfterIndex === undefined) return [...prev, copy]
      const next = [...prev]
      next.splice(insertAfterIndex + 1, 0, copy)
      return next
    })
  }

  const removeRow = (key: string) => {
    setDrafts((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.key !== key)))
  }

  const itemsJson = JSON.stringify(
    drafts.map((d) => ({
      session_day: d.session_day,
      section: d.section,
      seat_note: d.seat_note,
      ticket_type: d.ticket_type,
      quantity: d.quantity,
      price: d.price,
    })),
  )

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="flex items-center gap-1.5 text-base font-bold">
          <Layers className="size-4 text-primary" aria-hidden />
          批量上架門票（同一演出可一次過加多日多行）
        </h2>
        <p className="text-xs text-muted-foreground">
          揀選演出後可以按「+ 加多一行」或「複製此行」，一次過上架多日、多閘／多行飛源；下方列表亦會自動聚焦喺該演出方便集中改張數同價錢。
        </p>
      </div>

      <input type="hidden" name="event_id" value={matchedEvent?.id ?? ''} />
      <input type="hidden" name="items_json" value={itemsJson} />

      {/* Show Name Combobox */}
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
              onShowTitleChange(e.target.value)
              setDropdownOpen(true)
            }}
            placeholder="揀選現有演出，或直接輸入新演出名稱（例如：劉德華演唱會）…"
            className="h-11 pr-16"
          />
          <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
            {showTitle && (
              <button
                type="button"
                aria-label="清除演出名稱"
                onClick={() => {
                  onShowTitleChange('')
                  setNewShowVenue('')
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
              const rem = remainingByNorm.get(norm) ?? 0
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
                      {[ev.venue || '未填場地', `${count} 組 · 剩 ${rem} 張`].join(' · ')}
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
                  onShowTitleChange(cleanedTitle)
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
            <span className="text-xs text-muted-foreground">快速揀選演出：</span>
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

      {/* Existing Show Info Card */}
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
              自動沿用原本海報及場地，可以直接喺下面一次過新增多日、多行門票。
            </p>
          </div>
        </div>
      )}

      {/* New Show Setup Fields */}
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
              <VenueSelect id="nt-venue" name="venue" required label="演出場地" onValueChange={setNewShowVenue} />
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
                placeholder="例如：劉德華 / Coldplay"
                className="h-10 bg-background"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              封面海報（直式）<span className="text-destructive">*</span>
            </span>
            <label
              htmlFor="nt-poster"
              className="flex aspect-[3/4] w-36 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border-2 border-dashed border-border bg-background text-center text-xs text-muted-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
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

      {/* Batch Ticket Draft Rows */}
      <div className="flex flex-col gap-3 border-t border-border pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">準備上架嘅門票（共 {drafts.length} 組）</span>
          <span className="text-xs text-muted-foreground">可自由新增多日、多閘口／行數</span>
        </div>

        {drafts.map((row, index) => (
          <div key={row.key} className="flex flex-col gap-3 rounded-xl border border-border bg-muted/35 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                第 {index + 1} 組門票
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => duplicateRow(row, index)}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-xs font-medium hover:bg-muted"
                >
                  <Copy className="size-3" aria-hidden />
                  複製此行
                </button>
                {drafts.length > 1 && (
                  <button
                    type="button"
                    aria-label={`移除第 ${index + 1} 組`}
                    onClick={() => removeRow(row.key)}
                    className="flex size-7 items-center justify-center rounded-md text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Date Picker */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`day-${row.key}`} className="flex items-center gap-1 text-xs">
                <CalendarDays className="size-3.5 text-muted-foreground" aria-hidden />
                演出日期 <span className="text-destructive">*</span>
              </Label>
              <Input
                id={`day-${row.key}`}
                type="date"
                required
                value={row.session_day}
                onChange={(e) => updateDraft(row.key, { session_day: e.target.value })}
                className="h-10 bg-background"
              />
              {existingSessions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[11px] text-muted-foreground">現有日期：</span>
                  {existingSessions.map(([day, label]) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => updateDraft(row.key, { session_day: day })}
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors',
                        row.session_day === day
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background hover:bg-muted',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Section + Venue-Aware Quick Seat Chips */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`sec-${row.key}`} className="text-xs">
                區域 / 行數 / 票面價 <span className="text-destructive">*</span>
              </Label>
              <Input
                id={`sec-${row.key}`}
                required
                maxLength={500}
                value={row.section}
                onChange={(e) => updateDraft(row.key, { section: e.target.value })}
                placeholder="例如：紅閘 A行 / 黃閘 B行 / VIP 企位"
                className="h-10 bg-background"
              />
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[11px] text-muted-foreground">快捷填入：</span>
                {seatChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => appendChipToSection(row.key, chip)}
                    className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium hover:border-primary hover:bg-muted"
                  >
                    + {chip.trim()}
                  </button>
                ))}
              </div>
            </div>

            {/* Free-text seat details */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`note-${row.key}`} className="text-xs">
                文字版座位詳情（選填，自由輸入無限制）
              </Label>
              <Textarea
                id={`note-${row.key}`}
                rows={2}
                maxLength={2000}
                value={row.seat_note}
                onChange={(e) => updateDraft(row.key, { seat_note: e.target.value })}
                placeholder="例如：第 5 行 12-15 號、4 張連位、無遮擋…"
                className="bg-background text-sm"
              />
            </div>

            {/* Type / Quantity / Price */}
            <div className="grid grid-cols-3 gap-2">
              <div className="flex flex-col gap-1">
                <Label htmlFor={`type-${row.key}`} className="text-xs">
                  類型
                </Label>
                <select
                  id={`type-${row.key}`}
                  value={row.ticket_type}
                  onChange={(e) => updateDraft(row.key, { ticket_type: e.target.value as TicketType })}
                  className={selectClass}
                >
                  {TICKET_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {TICKET_TYPE_LABEL[t]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor={`qty-${row.key}`} className="text-xs">
                  庫存張數 <span className="text-destructive">*</span>
                </Label>
                <Input
                  id={`qty-${row.key}`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={999}
                  step={1}
                  required
                  value={row.quantity}
                  onChange={(e) => updateDraft(row.key, { quantity: e.target.value })}
                  placeholder="例如：4"
                  className="h-10 bg-background"
                />
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor={`price-${row.key}`} className="text-xs">
                  單張 HK$ <span className="text-destructive">*</span>
                </Label>
                <Input
                  id={`price-${row.key}`}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  required
                  value={row.price}
                  onChange={(e) => updateDraft(row.key, { price: e.target.value })}
                  placeholder="1580"
                  className="h-10 bg-background"
                />
              </div>
            </div>
          </div>
        ))}

        {/* Add / Duplicate Row Controls */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={addNewRow}
            disabled={drafts.length >= 50}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-dashed border-primary/50 bg-background text-sm font-semibold text-primary hover:bg-muted disabled:opacity-50"
          >
            <Plus className="size-4" aria-hidden />
            加多一行（不同日/區）
          </button>
          <button
            type="button"
            onClick={() => {
              const last = drafts.at(-1)
              if (last) duplicateRow(last)
            }}
            disabled={drafts.length >= 50}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-background text-sm font-medium hover:bg-muted disabled:opacity-50"
          >
            <Copy className="size-3.5" aria-hidden />
            複製最後一行
          </button>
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
            : drafts.length > 1
              ? isNewShow
                ? `建立新演出並一次過上架 ${drafts.length} 組門票`
                : `一次過上架全部（${drafts.length} 組門票）`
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

type EditableRow = {
  session_day: string
  section: string
  seat_note: string
  ticket_type: TicketType
  quantity: string
  price: string
  status: TicketStatus
}

function ticketToEditable(t: Ticket): EditableRow {
  return {
    session_day: toHKDateValue(t.session_date),
    section: t.section,
    seat_note: t.seat_note ?? '',
    ticket_type: t.ticket_type,
    quantity: String(t.quantity),
    price: String(Number(t.price)),
    status: t.status,
  }
}

function isRowDirty(original: Ticket, draft?: EditableRow) {
  if (!draft) return false
  return (
    draft.session_day !== toHKDateValue(original.session_date) ||
    draft.section.trim() !== original.section.trim() ||
    draft.seat_note.trim() !== (original.seat_note ?? '').trim() ||
    draft.ticket_type !== original.ticket_type ||
    Number(draft.quantity) !== original.quantity ||
    Number(draft.price) !== Number(original.price) ||
    draft.status !== original.status
  )
}

function GroupedInventoryEditor({
  tickets,
  totalTicketsCount,
  focusedEvent,
  hasMatchedEvent,
  viewScope,
  onToggleScope,
  uniqueEvents,
  eventById,
  ticketCountsByNorm,
  remainingByNorm,
  onSelectShow,
}: {
  tickets: Ticket[]
  totalTicketsCount: number
  focusedEvent: ShowEvent | null
  hasMatchedEvent: boolean
  viewScope: 'auto' | 'all'
  onToggleScope: () => void
  uniqueEvents: ShowEvent[]
  eventById: Map<string, ShowEvent>
  ticketCountsByNorm: Map<string, number>
  remainingByNorm: Map<string, number>
  onSelectShow: (title: string) => void
}) {
  const [edits, setEdits] = useState<Record<string, EditableRow>>({})
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const [isSaving, startSaving] = useTransition()
  const [saveError, setSaveError] = useState('')
  const [saveSuccess, setSaveSuccess] = useState('')

  const ticketById = useMemo(() => {
    const m = new Map<string, Ticket>()
    for (const t of tickets) m.set(t.id, t)
    return m
  }, [tickets])

  const dirtyList = useMemo(() => {
    const out: BatchTicketUpdate[] = []
    for (const [id, draft] of Object.entries(edits)) {
      const orig = ticketById.get(id)
      if (!orig || !isRowDirty(orig, draft)) continue
      out.push({
        id,
        session_day: draft.session_day,
        section: draft.section,
        seat_note: draft.seat_note,
        ticket_type: draft.ticket_type,
        quantity: Number(draft.quantity),
        price: Number(draft.price),
        status: draft.status,
      })
    }
    return out
  }, [edits, ticketById])

  // Group visible tickets by Show Date (YYYY-MM-DD in HK time)
  const groupedByDate = useMemo(() => {
    const map = new Map<string, { label: string; rows: Ticket[]; remainingQty: number }>()
    for (const t of tickets) {
      const key = sessionDayKey(t.session_date)
      const current = map.get(key) ?? { label: formatSession(t.session_date), rows: [], remainingQty: 0 }
      current.rows.push(t)
      if (t.status === 'available') {
        current.remainingQty += Number(t.quantity || 0)
      }
      map.set(key, current)
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [tickets])

  const totalRemaining = useMemo(
    () => tickets.filter((t) => t.status === 'available').reduce((sum, t) => sum + Number(t.quantity || 0), 0),
    [tickets],
  )

  const patchTicketEdit = (ticket: Ticket, patch: Partial<EditableRow>) => {
    setSaveError('')
    setSaveSuccess('')
    setEdits((prev) => {
      const base = prev[ticket.id] ?? ticketToEditable(ticket)
      const next = { ...base, ...patch }
      // Auto-sync status when restocking from sold or zeroing stock
      if (patch.quantity !== undefined) {
        const qNum = Number(patch.quantity)
        if (qNum === 0) next.status = 'sold'
        else if (qNum > 0 && base.status === 'sold' && patch.status === undefined) next.status = 'available'
      }
      return { ...prev, [ticket.id]: next }
    })
  }

  const handleSaveAll = () => {
    if (dirtyList.length === 0) return
    for (const item of dirtyList) {
      const raw = edits[item.id]
      if (!raw || raw.quantity.trim() === '' || raw.price.trim() === '') {
        setSaveError('有已修改門票嘅張數或價錢留空咗，請先填寫清楚再儲存。')
        return
      }
    }
    setSaveError('')
    startSaving(async () => {
      const res = await batchUpdateTickets(dirtyList)
      if (!res.ok) {
        setSaveError(res.error ?? '儲存失敗，請再試。')
        return
      }
      const savedCount = dirtyList.length
      setEdits({})
      setSaveSuccess(`已一次過更新 ${savedCount} 組門票！`)
      setTimeout(() => setSaveSuccess(''), 4000)
    })
  }

  return (
    <section aria-label="現有飛源管理" className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold">
            {focusedEvent ? `「${focusedEvent.title}」現有飛源` : '全部演出已上架門票'}
          </h2>
          <p className="text-xs text-muted-foreground">
            共 {groupedByDate.length} 個演出日期 · {tickets.length} 組門票 · 現貨剩餘 {totalRemaining} 張（改完多行後可一鍵全部儲存）
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasMatchedEvent && (
            <button
              type="button"
              onClick={onToggleScope}
              className="h-10 shrink-0 rounded-lg border border-border bg-card px-3 text-xs font-semibold hover:bg-muted"
            >
              {viewScope === 'auto' ? `睇全部演出（${totalTicketsCount}）` : '只睇目前演出'}
            </button>
          )}
          {!focusedEvent && uniqueEvents.length > 0 && (
            <div className="w-full sm:w-56">
              <label htmlFor="tm-jump-show" className="sr-only">
                揀選演出集中管理
              </label>
              <select
                id="tm-jump-show"
                value=""
                onChange={(e) => {
                  if (e.target.value) onSelectShow(e.target.value)
                }}
                className={selectClass}
              >
                <option value="">切換去指定演出集中管理…</option>
                {uniqueEvents.map((e) => {
                  const norm = normalizeShowTitle(e.title)
                  const count = ticketCountsByNorm.get(norm) ?? 0
                  const rem = remainingByNorm.get(norm) ?? 0
                  return (
                    <option key={e.id} value={e.title}>
                      {e.title}（{count} 組 / 剩 {rem} 張）
                    </option>
                  )
                })}
              </select>
            </div>
          )}
        </div>
      </div>

      {saveError && (
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
          {saveError}
        </p>
      )}
      {saveSuccess && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-success/10 p-3 text-sm font-medium text-success">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          {saveSuccess}
        </p>
      )}

      {groupedByDate.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card py-10 text-center text-sm text-muted-foreground">
          {focusedEvent ? `「${focusedEvent.title}」暫時未有門票，喺上面一次過批量上架啦！` : '暫時未有任何門票。'}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {groupedByDate.map(([dayKey, group]) => (
            <div key={dayKey} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 px-1">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                  <CalendarDays className="size-4 text-primary" aria-hidden />
                  {group.label}
                </h3>
                <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                  {group.rows.length} 組 · 剩餘 {group.remainingQty} 張
                </span>
              </div>

              <ul className="flex flex-col gap-2.5">
                {group.rows.map((ticket) => {
                  const current = edits[ticket.id] ?? ticketToEditable(ticket)
                  const dirty = isRowDirty(ticket, edits[ticket.id])
                  const expanded = !!expandedIds[ticket.id]
                  const showBadgeTitle = !focusedEvent ? eventById.get(ticket.event_id)?.title : undefined

                  return (
                    <EditableTicketCard
                      key={ticket.id}
                      ticket={ticket}
                      draft={current}
                      dirty={dirty}
                      expanded={expanded}
                      showBadgeTitle={showBadgeTitle}
                      disabled={isSaving}
                      onToggleExpand={() =>
                        setExpandedIds((prev) => ({ ...prev, [ticket.id]: !prev[ticket.id] }))
                      }
                      onPatch={(patch) => patchTicketEdit(ticket, patch)}
                      onReset={() =>
                        setEdits((prev) => {
                          const next = { ...prev }
                          delete next[ticket.id]
                          return next
                        })
                      }
                    />
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Sticky Bulk Save Bar */}
      {dirtyList.length > 0 && (
        <div className="sticky bottom-3 z-30 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/30 bg-primary p-3 text-primary-foreground shadow-xl">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-full bg-success text-xs font-bold text-success-foreground">
              {dirtyList.length}
            </span>
            <span className="text-sm font-semibold">已修改 {dirtyList.length} 組門票（未儲存）</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                setEdits({})
                setSaveError('')
              }}
              className="flex h-10 items-center gap-1 rounded-xl bg-primary-foreground/15 px-3 text-xs font-semibold text-primary-foreground hover:bg-primary-foreground/25 disabled:opacity-50"
            >
              <RotateCcw className="size-3.5" aria-hidden />
              重設
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveAll}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-success px-4 text-sm font-bold text-success-foreground hover:opacity-90 disabled:opacity-60"
            >
              {isSaving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
              一鍵儲存全部修改
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

function EditableTicketCard({
  ticket,
  draft,
  dirty,
  expanded,
  showBadgeTitle,
  disabled,
  onToggleExpand,
  onPatch,
  onReset,
}: {
  ticket: Ticket
  draft: EditableRow
  dirty: boolean
  expanded: boolean
  showBadgeTitle?: string
  disabled: boolean
  onToggleExpand: () => void
  onPatch: (patch: Partial<EditableRow>) => void
  onReset: () => void
}) {
  const [isDeleting, startDeleting] = useTransition()
  const [deleteError, setDeleteError] = useState('')
  const parsedQty = Number(draft.quantity)

  const stepQty = (delta: number) => {
    const next = Math.max(0, Math.min(999, (Number.isFinite(parsedQty) ? parsedQty : ticket.quantity) + delta))
    onPatch({ quantity: String(next) })
  }

  return (
    <li
      className={cn(
        'flex flex-col gap-3 rounded-2xl border bg-card p-3.5 transition-colors',
        dirty ? 'border-primary ring-2 ring-primary/15' : 'border-border',
        (disabled || isDeleting) && 'opacity-65',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {showBadgeTitle && (
              <span className="max-w-full truncate rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">
                {showBadgeTitle}
              </span>
            )}
            {dirty && (
              <span className="rounded-md bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
                未儲存
              </span>
            )}
          </div>
          <p className="mt-0.5 font-semibold">{draft.section || ticket.section}</p>
          <p className="text-xs text-muted-foreground">
            {[TICKET_TYPE_LABEL[draft.ticket_type], `${draft.quantity} 張`, formatPrice(Number(draft.price) || 0) + '/張'].join(' · ')}
          </p>
          {!expanded && draft.seat_note && (
            <p className="mt-1.5 rounded-lg bg-muted/70 px-2.5 py-1.5 text-xs whitespace-pre-line text-foreground">
              {draft.seat_note}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {dirty && (
            <button
              type="button"
              title="還原此行"
              onClick={onReset}
              className="flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted"
            >
              <RotateCcw className="size-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleExpand}
            className={cn(
              'flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium hover:bg-muted',
              expanded ? 'border-primary bg-primary/5 text-primary' : 'border-border text-foreground',
            )}
          >
            <Pencil className="size-3" aria-hidden />
            {expanded ? '收起' : '改座位/日期'}
          </button>
          <button
            type="button"
            aria-label="刪除門票"
            disabled={disabled || isDeleting}
            onClick={() => {
              if (!confirm('確定刪除呢組門票？')) return
              startDeleting(async () => {
                const res = await deleteTicket(ticket.id)
                if (!res.ok) setDeleteError(res.error ?? '刪除失敗')
              })
            }}
            className="flex size-8 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>

      {/* Expandable Full Details Editor (Date / Section / Free-Text Seat Note / Type) */}
      {expanded && (
        <div className="grid gap-2.5 rounded-xl bg-muted/50 p-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`ed-day-${ticket.id}`} className="text-xs">
              演出日期
            </Label>
            <Input
              id={`ed-day-${ticket.id}`}
              type="date"
              value={draft.session_day}
              onChange={(e) => onPatch({ session_day: e.target.value })}
              className="h-9 bg-background"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`ed-type-${ticket.id}`} className="text-xs">
              門票類型
            </Label>
            <select
              id={`ed-type-${ticket.id}`}
              value={draft.ticket_type}
              onChange={(e) => onPatch({ ticket_type: e.target.value as TicketType })}
              className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {TICKET_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TICKET_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <Label htmlFor={`ed-sec-${ticket.id}`} className="text-xs">
              區域 / 行數 / 票面價
            </Label>
            <Input
              id={`ed-sec-${ticket.id}`}
              maxLength={500}
              value={draft.section}
              onChange={(e) => onPatch({ section: e.target.value })}
              className="h-9 bg-background"
            />
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <Label htmlFor={`ed-note-${ticket.id}`} className="text-xs">
              文字版座位詳情
            </Label>
            <Textarea
              id={`ed-note-${ticket.id}`}
              rows={2}
              maxLength={2000}
              value={draft.seat_note}
              onChange={(e) => onPatch({ seat_note: e.target.value })}
              className="bg-background text-sm"
            />
          </div>
        </div>
      )}

      {/* Quick Inline Stock Quantity & Price Controls */}
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="flex items-center gap-1.5">
          <label htmlFor={`qty-${ticket.id}`} className="w-14 shrink-0 text-xs font-medium text-muted-foreground">
            剩餘張數
          </label>
          <button
            type="button"
            aria-label="減少張數"
            disabled={disabled || parsedQty <= 0}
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
            value={draft.quantity}
            onChange={(e) => onPatch({ quantity: e.target.value })}
            className="h-9 text-center font-semibold"
          />
          <button
            type="button"
            aria-label="增加張數"
            disabled={disabled || parsedQty >= 999}
            onClick={() => stepQty(1)}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:opacity-40"
          >
            <Plus className="size-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <label htmlFor={`price-${ticket.id}`} className="w-14 shrink-0 text-xs font-medium text-muted-foreground">
            單張 HK$
          </label>
          <Input
            id={`price-${ticket.id}`}
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={draft.price}
            onChange={(e) => onPatch({ price: e.target.value })}
            className="h-9 font-semibold"
          />
        </div>
      </div>

      {/* Status Selector */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1" role="radiogroup" aria-label="門票狀態">
        {TICKET_STATUSES.map((s) => {
          const active = draft.status === s
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onPatch({ status: s })}
              className={cn(
                'h-8 rounded-lg text-xs font-semibold transition-colors',
                active ? STATUS_STYLE[s] : 'text-muted-foreground hover:bg-background',
              )}
            >
              {TICKET_STATUS_LABEL[s]}
            </button>
          )
        })}
      </div>

      {deleteError && (
        <p role="alert" className="text-xs text-destructive">
          {deleteError}
        </p>
      )}
    </li>
  )
}
