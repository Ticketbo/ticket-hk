'use client'

import { useActionState, useEffect, useState, useTransition } from 'react'
import { CalendarDays, ImageIcon, Loader2, Music, Pencil, Plus, Ticket as TicketIcon, Trash2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { VenueSelect } from './venue-select'
import { deleteEvent, saveEvent, type ActionResult } from '@/app/admin/actions'
import { CATEGORY_LABEL, EVENT_CATEGORIES, formatDateRangeFromYMD, type ShowEvent } from '@/lib/shop'
import { cn } from '@/lib/utils'

export function EventManager({
  events,
  ticketCounts,
  remainingCounts = {},
  onAddTicketForShow,
}: {
  events: ShowEvent[]
  ticketCounts: Record<string, number>
  remainingCounts?: Record<string, number>
  onAddTicketForShow?: (showTitle: string) => void
}) {
  const [editing, setEditing] = useState<ShowEvent | 'new' | null>(null)

  return (
    <div className="flex flex-col gap-4">
      {editing ? (
        <EventForm
          key={editing === 'new' ? 'new' : editing.id}
          event={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
          onAddTicketForShow={onAddTicketForShow}
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground"
        >
          <Plus className="size-5" aria-hidden />
          手動新增演出資料
        </button>
      )}

      {events.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">未有演出，可以直接喺「門票上架」一步新增演出同門票。</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {events.map((e) => (
            <EventRow
              key={e.id}
              event={e}
              ticketCount={ticketCounts[e.id] ?? 0}
              remainingCount={remainingCounts[e.id] ?? 0}
              onEdit={() => setEditing(e)}
              onAddTicket={onAddTicketForShow ? () => onAddTicketForShow(e.title) : undefined}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

function EventForm({
  event,
  onDone,
  onAddTicketForShow,
}: {
  event: ShowEvent | null
  onDone: () => void
  onAddTicketForShow?: (showTitle: string) => void
}) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveEvent, { ok: false })
  const [poster, setPoster] = useState<string | null>(event?.poster_url ?? null)
  const [seatMap, setSeatMap] = useState<string | null>(event?.seat_map_url ?? null)
  const [dateRangeText, setDateRangeText] = useState<string>(event?.date_range ?? '')
  const [startDate, setStartDate] = useState<string>('')
  const [endDate, setEndDate] = useState<string>('')

  useEffect(() => {
    if (state.ok) onDone()
  }, [state, onDone])

  const updateDateRange = (nextStart: string, nextEnd: string) => {
    setStartDate(nextStart)
    setEndDate(nextEnd)
    const formatted = formatDateRangeFromYMD(nextStart, nextEnd)
    if (formatted) setDateRangeText(formatted)
  }

  return (
    <form action={action} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">{event ? '編輯演出資料' : '新增演出資料'}</h2>
        {event && onAddTicketForShow && (
          <button
            type="button"
            onClick={() => onAddTicketForShow(event.title)}
            className="inline-flex items-center gap-1 rounded-lg bg-success px-3 py-1.5 text-xs font-semibold text-success-foreground hover:opacity-90"
          >
            <TicketIcon className="size-3.5" aria-hidden />
            為此演出加門票 / 價錢
          </button>
        )}
      </div>

      {event && <input type="hidden" name="id" value={event.id} />}

      <div className="flex flex-col gap-2">
        <Label htmlFor="ev-title">演出名稱</Label>
        <Input id="ev-title" name="title" required maxLength={200} defaultValue={event?.title} placeholder="例如：XXX 演唱會 2026" className="h-11" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="ev-artist">歌手 / 單位（選填）</Label>
          <Input id="ev-artist" name="artist" maxLength={200} defaultValue={event?.artist} className="h-11" />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="ev-cat">分類</Label>
          <select
            id="ev-cat"
            name="category"
            defaultValue={event?.category ?? 'concert'}
            className="h-11 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {EVENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <VenueSelect id="ev-venue" name="venue" defaultValue={event?.venue ?? ''} label="場地" />
        </div>
      </div>

      {/* Calendar date picker for date_range */}
      <div className="flex flex-col gap-2 rounded-xl bg-muted/60 p-3">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
          演出日期（撳日曆揀日期，自動填入）
        </span>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="ev-start-date" className="text-xs text-muted-foreground">
              開始日期
            </Label>
            <Input
              id="ev-start-date"
              type="date"
              value={startDate}
              onChange={(e) => updateDateRange(e.target.value, endDate)}
              className="h-10 bg-background"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="ev-end-date" className="text-xs text-muted-foreground">
              結束日期（多日場次選填）
            </Label>
            <Input
              id="ev-end-date"
              type="date"
              min={startDate || undefined}
              value={endDate}
              onChange={(e) => updateDateRange(startDate, e.target.value)}
              className="h-10 bg-background"
            />
          </div>
        </div>
        <div className="flex flex-col gap-1 pt-1">
          <Label htmlFor="ev-date" className="text-xs text-muted-foreground">
            日期顯示文字（會自動由日曆生成，亦可自由修改；上架門票後首頁亦會自動同步場次日期）
          </Label>
          <Input
            id="ev-date"
            name="date_range"
            maxLength={100}
            value={dateRangeText}
            onChange={(e) => setDateRangeText(e.target.value)}
            placeholder="例如：2026年8月15日 – 8月17日"
            className="h-10 bg-background"
          />
        </div>
      </div>

      {/* Poster Upload + Optional Seat Map Image */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">封面海報（直式）</span>
          <label
            htmlFor="ev-poster"
            className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border-2 border-dashed border-border bg-muted text-center text-xs text-muted-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            {poster ? (
              <img src={poster} alt="" className="size-full object-cover" />
            ) : (
              <>
                <ImageIcon className="size-6" aria-hidden />
                撳此上傳海報
              </>
            )}
            <input
              id="ev-poster"
              name="poster"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) setPoster(URL.createObjectURL(file))
              }}
            />
          </label>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">座位表圖片（選填）</span>
          <label
            htmlFor="ev-seatmap"
            className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border-2 border-dashed border-border bg-muted text-center text-xs text-muted-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            {seatMap ? (
              <img src={seatMap} alt="" className="size-full object-cover" />
            ) : (
              <>
                <ImageIcon className="size-6" aria-hidden />
                <span>撳此上傳座位表</span>
                <span className="text-[11px]">唔上傳就唔顯示</span>
              </>
            )}
            <input
              id="ev-seatmap"
              name="seat_map"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) setSeatMap(URL.createObjectURL(file))
              }}
            />
          </label>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        大 Show 如紅館／啟德想加座位圖可喺上面選填上傳（唔上傳前台會自動隱藏）；每組門票嘅文字版座位、張數同價錢請喺「門票上架」批量管理。
      </p>

      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={onDone} className="h-11 flex-1 rounded-xl border border-border font-medium hover:bg-muted">
          取消
        </button>
        <button
          type="submit"
          disabled={pending}
          className="flex h-11 flex-[2] items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {event ? '儲存修改' : '新增演出'}
        </button>
      </div>
    </form>
  )
}

function EventRow({
  event,
  ticketCount,
  remainingCount,
  onEdit,
  onAddTicket,
}: {
  event: ShowEvent
  ticketCount: number
  remainingCount: number
  onEdit: () => void
  onAddTicket?: () => void
}) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  return (
    <li className={cn('flex gap-3 rounded-2xl border border-border bg-card p-3', isPending && 'opacity-60')}>
      <div className="aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
        {event.poster_url ? (
          <img src={event.poster_url} alt="" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <Music className="size-5" aria-hidden />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="line-clamp-2 font-semibold">{event.title}</p>
        <p className="truncate text-xs text-muted-foreground">
          {[CATEGORY_LABEL[event.category], event.venue, event.date_range].filter(Boolean).join(' · ')}
        </p>
        <p className="text-xs text-muted-foreground">
          剩餘 {remainingCount} 張 · {ticketCount} 組門票
        </p>
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          {onAddTicket && (
            <button
              type="button"
              onClick={onAddTicket}
              className="flex h-9 items-center gap-1 rounded-lg bg-success px-3 text-sm font-semibold text-success-foreground hover:opacity-90"
            >
              <Plus className="size-3.5" aria-hidden />
              上架門票 / 價錢
            </button>
          )}
          <button type="button" onClick={onEdit} className="flex h-9 items-center gap-1 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted">
            <Pencil className="size-3.5" aria-hidden />
            編輯
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              if (!confirm(`確定刪除「${event.title}」？相關門票會一併刪除。`)) return
              startTransition(async () => {
                const res = await deleteEvent(event.id)
                if (!res.ok) setError(res.error ?? '刪除失敗')
              })
            }}
            className="flex h-9 items-center gap-1 rounded-lg px-3 text-sm font-medium text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="size-3.5" aria-hidden />
            刪除
          </button>
        </div>
      </div>
    </li>
  )
}
