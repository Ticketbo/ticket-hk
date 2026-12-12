'use client'

import { useActionState, useEffect, useState, useTransition } from 'react'
import { ImageIcon, Loader2, Music, Pencil, Plus, Trash2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { deleteEvent, saveEvent, type ActionResult } from '@/app/admin/actions'
import { CATEGORY_LABEL, EVENT_CATEGORIES, type ShowEvent } from '@/lib/shop'
import { cn } from '@/lib/utils'

export function EventManager({ events, ticketCounts }: { events: ShowEvent[]; ticketCounts: Record<string, number> }) {
  const [editing, setEditing] = useState<ShowEvent | 'new' | null>(null)

  return (
    <div className="flex flex-col gap-4">
      {editing ? (
        <EventForm key={editing === 'new' ? 'new' : editing.id} event={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      ) : (
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground"
        >
          <Plus className="size-5" aria-hidden />
          新增演出
        </button>
      )}

      {events.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">未有演出，喺上面新增第一個啦。</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {events.map((e) => (
            <EventRow key={e.id} event={e} ticketCount={ticketCounts[e.id] ?? 0} onEdit={() => setEditing(e)} />
          ))}
        </ul>
      )}
    </div>
  )
}

function EventForm({ event, onDone }: { event: ShowEvent | null; onDone: () => void }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveEvent, { ok: false })
  const [poster, setPoster] = useState<string | null>(event?.poster_url ?? null)
  const [seatMap, setSeatMap] = useState<string | null>(event?.seat_map_url ?? null)

  useEffect(() => {
    if (state.ok) onDone()
  }, [state, onDone])

  const preview = (setter: (v: string | null) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    setter(file ? URL.createObjectURL(file) : null)
  }

  return (
    <form action={action} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <h2 className="font-semibold">{event ? '編輯演出' : '新增演出'}</h2>
      {event && <input type="hidden" name="id" value={event.id} />}

      <div className="flex flex-col gap-2">
        <Label htmlFor="ev-title">演出名稱</Label>
        <Input id="ev-title" name="title" required maxLength={200} defaultValue={event?.title} placeholder="例如：XXX 演唱會 2026" className="h-11" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="ev-artist">歌手 / 單位</Label>
          <Input id="ev-artist" name="artist" maxLength={200} defaultValue={event?.artist} className="h-11" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ev-venue">場地</Label>
          <Input id="ev-venue" name="venue" maxLength={200} defaultValue={event?.venue} placeholder="例如：紅館 / 啟德主場館 / 亞博" className="h-11" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ev-date">演出日期範圍</Label>
          <Input id="ev-date" name="date_range" maxLength={100} defaultValue={event?.date_range} placeholder="例如：2026年8月15-17日" className="h-11" />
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
      </div>

      <div className="grid grid-cols-2 gap-3">
        <ImagePicker id="ev-poster" name="poster" label="海報圖（直式）" src={poster} onChange={preview(setPoster)} aspect="aspect-[3/4]" />
        <ImagePicker id="ev-seat" name="seat_map" label="座位表圖片" src={seatMap} onChange={preview(setSeatMap)} aspect="aspect-[3/4]" />
      </div>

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

function ImagePicker({
  id,
  name,
  label,
  src,
  onChange,
  aspect,
}: {
  id: string
  name: string
  label: string
  src: string | null
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  aspect: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{label}</span>
      <label
        htmlFor={id}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border-2 border-dashed border-border bg-muted text-center text-xs text-muted-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
          aspect,
        )}
      >
        {src ? (
          <img src={src} alt="" className="size-full object-cover" />
        ) : (
          <>
            <ImageIcon className="size-6" aria-hidden />
            撳此上傳
          </>
        )}
        <input id={id} name={name} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={onChange} />
      </label>
    </div>
  )
}

function EventRow({ event, ticketCount, onEdit }: { event: ShowEvent; ticketCount: number; onEdit: () => void }) {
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
          {ticketCount} 組門票 · {event.seat_map_url ? '已有座位表' : '未有座位表'}
        </p>
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        <div className="mt-auto flex gap-2 pt-1">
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
