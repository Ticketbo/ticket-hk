'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { checkPassword, clearAdminSession, createAdminSession, requireAdmin } from '@/lib/admin-auth'
import { getServiceClient } from '@/lib/supabase/service'
import {
  ALLOWED_IMAGE_TYPES,
  EVENT_CATEGORIES,
  MAX_IMAGE_BYTES,
  ORDER_STATUSES,
  TICKET_STATUSES,
  TICKET_TYPES,
  UUID_RE,
  cleanShowTitle,
  imageExtension,
  normalizeShowTitle,
  type EventCategory,
  type OrderStatus,
  type TicketStatus,
  type TicketType,
} from '@/lib/shop'

export type ActionResult = { ok: boolean; error?: string }
export type TicketActionResult = {
  ok: boolean
  error?: string
  eventId?: string
  eventTitle?: string
  createdNewShow?: boolean
  addedCount?: number
  submittedAt?: number
}

export type BatchTicketUpdate = {
  id: string
  session_day: string
  section: string
  seat_note: string
  ticket_type: TicketType
  quantity: number
  price: number
  status: TicketStatus
}

const BUCKET = 'events'
const PUBLIC_MARKER = `/storage/v1/object/public/${BUCKET}/`

function refresh() {
  revalidatePath('/', 'layout')
}

function str(formData: FormData, key: string) {
  const v = formData.get(key)
  return typeof v === 'string' ? v.trim() : ''
}

function parsePrice(raw: unknown) {
  const n = Number(raw)
  if (raw === '' || !Number.isFinite(n) || n < 0 || n > 9_999_999) return null
  return Math.round(n * 100) / 100
}

function parseSession(raw: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const d = new Date(`${raw}T12:00:00+08:00`)
    return Number.isNaN(d.getTime()) ? null : d.toISOString()
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) {
    const d = new Date(`${raw}:00+08:00`)
    return Number.isNaN(d.getTime()) ? null : d.toISOString()
  }
  return null
}

async function uploadImage(file: FormDataEntryValue | null, folder: string) {
  if (!(file instanceof File) || file.size === 0) return { url: null as string | null }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return { error: '圖片只接受 JPG、PNG、WEBP 或 GIF。' }
  if (file.size > MAX_IMAGE_BYTES) return { error: '圖片唔可以大過 5MB。' }
  const supabase = getServiceClient()
  const path = `${folder}/${randomUUID()}.${imageExtension(file.type)}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type })
  if (error) return { error: '圖片上傳失敗，請再試。' }
  return { url: supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl }
}

async function removeImages(urls: (string | null | undefined)[]) {
  const paths = urls
    .filter((u): u is string => !!u && u.includes(PUBLIC_MARKER))
    .map((u) => decodeURIComponent(u.split(PUBLIC_MARKER)[1]))
  if (paths.length) await getServiceClient().storage.from(BUCKET).remove(paths)
}

export async function login(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  if (!process.env.ADMIN_PASSWORD) return { ok: false, error: '未設定管理密碼 (ADMIN_PASSWORD)。' }
  const password = formData.get('password')
  if (typeof password !== 'string' || !checkPassword(password)) {
    await new Promise((r) => setTimeout(r, 600))
    return { ok: false, error: '密碼唔啱，請再試。' }
  }
  await createAdminSession()
  revalidatePath('/admin')
  return { ok: true }
}

export async function logout() {
  await clearAdminSession()
  revalidatePath('/admin')
}

/* ---------- Events ---------- */

export async function saveEvent(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin()
  const id = str(formData, 'id')
  const title = cleanShowTitle(str(formData, 'title'))
  const artist = str(formData, 'artist')
  const venue = str(formData, 'venue')
  const dateRange = str(formData, 'date_range')
  const category = str(formData, 'category') as EventCategory

  if (id && !UUID_RE.test(id)) return { ok: false, error: '演出資料無效。' }
  if (title.length < 1 || title.length > 200) return { ok: false, error: '請填寫演出名稱（最多 200 字）。' }
  if (artist.length > 200 || venue.length > 200) return { ok: false, error: '歌手或場地太長（最多 200 字）。' }
  if (dateRange.length > 100) return { ok: false, error: '日期範圍太長（最多 100 字）。' }
  if (!EVENT_CATEGORIES.includes(category)) return { ok: false, error: '請選擇分類。' }

  const supabase = getServiceClient()
  const { data: existingEvents, error: checkError } = await supabase.from('events').select('id, title')
  if (checkError) return { ok: false, error: '檢查演出名稱失敗，請再試。' }
  const normTitle = normalizeShowTitle(title)
  const duplicate = (existingEvents ?? []).find((e) => e.id !== id && normalizeShowTitle(e.title) === normTitle)
  if (duplicate) {
    return { ok: false, error: `「${duplicate.title}」已經存在，請直接喺門票上架揀選該演出。` }
  }

  const poster = await uploadImage(formData.get('poster'), 'posters')
  if ('error' in poster) return { ok: false, error: poster.error }
  const seatMap = await uploadImage(formData.get('seat_map'), 'seatmaps')
  if ('error' in seatMap) {
    await removeImages([poster.url])
    return { ok: false, error: seatMap.error }
  }

  const fields: Record<string, unknown> = { title, artist, venue, date_range: dateRange, category }
  if (poster.url) fields.poster_url = poster.url
  if (seatMap.url) fields.seat_map_url = seatMap.url

  if (id) {
    const { data: existing } = await supabase.from('events').select('poster_url, seat_map_url').eq('id', id).maybeSingle()
    if (!existing) {
      await removeImages([poster.url, seatMap.url])
      return { ok: false, error: '搵唔到呢個演出。' }
    }
    const { error } = await supabase.from('events').update(fields).eq('id', id)
    if (error) {
      await removeImages([poster.url, seatMap.url])
      return { ok: false, error: error.code === '23505' ? '同名演出已經存在。' : '更新演出失敗。' }
    }
    await removeImages([poster.url ? existing.poster_url : null, seatMap.url ? existing.seat_map_url : null])
  } else {
    const { error } = await supabase.from('events').insert(fields)
    if (error) {
      await removeImages([poster.url, seatMap.url])
      return { ok: false, error: error.code === '23505' ? '同名演出已經存在。' : '新增演出失敗。' }
    }
  }

  refresh()
  return { ok: true }
}

export async function deleteEvent(id: string): Promise<ActionResult> {
  await requireAdmin()
  if (!UUID_RE.test(id)) return { ok: false, error: '演出無效。' }
  const supabase = getServiceClient()
  const { data } = await supabase.from('events').select('poster_url, seat_map_url').eq('id', id).maybeSingle()
  const { error } = await supabase.from('events').delete().eq('id', id)
  if (error) return { ok: false, error: '刪除失敗。' }
  await removeImages([data?.poster_url, data?.seat_map_url])
  refresh()
  return { ok: true }
}

/* ---------- Tickets ---------- */

export async function createTicketsBatch(_prev: TicketActionResult, formData: FormData): Promise<TicketActionResult> {
  await requireAdmin()
  const selectedEventId = str(formData, 'event_id')
  const showTitle = cleanShowTitle(str(formData, 'show_title'))
  const rawItems = str(formData, 'items_json')

  if (showTitle.length < 1 || showTitle.length > 200) {
    return { ok: false, error: '請揀選現有演出，或直接輸入新演出名稱（最多 200 字）。' }
  }

  let parsedItems: unknown
  try {
    parsedItems = JSON.parse(rawItems)
  } catch {
    return { ok: false, error: '門票清單格式無效，請重新提交。' }
  }

  if (!Array.isArray(parsedItems) || parsedItems.length === 0) {
    return { ok: false, error: '請最少填寫一組門票。' }
  }
  if (parsedItems.length > 50) {
    return { ok: false, error: '每次最多可以一次過上架 50 組門票。' }
  }

  const validatedRows: {
    session_date: string
    section: string
    seat_note: string
    ticket_type: TicketType
    quantity: number
    price: number
    status: 'available'
  }[] = []

  for (let i = 0; i < parsedItems.length; i++) {
    const item = parsedItems[i] as Record<string, unknown>
    const rowNo = i + 1
    const session = parseSession(typeof item.session_day === 'string' ? item.session_day.trim() : '')
    const section = typeof item.section === 'string' ? item.section.trim() : ''
    const seatNote = typeof item.seat_note === 'string' ? item.seat_note.trim() : ''
    const ticketType = (typeof item.ticket_type === 'string' && item.ticket_type.trim() ? item.ticket_type.trim() : 'physical') as TicketType
    const quantity = Number(item.quantity)
    const price = parsePrice(item.price)

    if (!session) return { ok: false, error: `第 ${rowNo} 行：請喺日期表揀選演出日期。` }
    if (section.length < 1 || section.length > 500) return { ok: false, error: `第 ${rowNo} 行：請填寫區域 / 票面價。` }
    if (seatNote.length > 2000) return { ok: false, error: `第 ${rowNo} 行：座位詳情太長（最多 2000 字）。` }
    if (!TICKET_TYPES.includes(ticketType)) return { ok: false, error: `第 ${rowNo} 行：請選擇門票類型。` }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
      return { ok: false, error: `第 ${rowNo} 行：張數要喺 1 至 999 之間。` }
    }
    if (price === null) return { ok: false, error: `第 ${rowNo} 行：請填寫有效單張價錢。` }

    validatedRows.push({
      session_date: session,
      section,
      seat_note: seatNote,
      ticket_type: ticketType,
      quantity,
      price,
      status: 'available',
    })
  }

  const supabase = getServiceClient()
  const { data: allEvents, error: eventsError } = await supabase
    .from('events')
    .select('id, title, poster_url, created_at')
    .order('created_at', { ascending: true })

  if (eventsError) return { ok: false, error: '讀取現有演出失敗，請稍後再試。' }

  const normTarget = normalizeShowTitle(showTitle)
  const eventRows = (allEvents ?? []) as { id: string; title: string; poster_url: string | null; created_at: string }[]

  let matchedEvent =
    UUID_RE.test(selectedEventId)
      ? eventRows.find((e) => e.id === selectedEventId && normalizeShowTitle(e.title) === normTarget)
      : undefined
  if (!matchedEvent) {
    const sameTitleEvents = eventRows.filter((e) => normalizeShowTitle(e.title) === normTarget)
    matchedEvent = sameTitleEvents.find((e) => !!e.poster_url) ?? sameTitleEvents[0]
  }

  let resolvedEventId = matchedEvent?.id ?? ''
  let resolvedEventTitle = matchedEvent?.title ?? showTitle
  let createdNewShow = false
  let newlyCreatedEventId: string | null = null
  const uploadedUrls: (string | null)[] = []

  if (!matchedEvent) {
    const venue = str(formData, 'venue')
    const artist = str(formData, 'artist')
    const rawCategory = str(formData, 'category')
    const category: EventCategory = EVENT_CATEGORIES.includes(rawCategory as EventCategory)
      ? (rawCategory as EventCategory)
      : 'concert'
    const posterFile = formData.get('poster')
    const seatMapFile = formData.get('seat_map')

    if (venue.length < 1 || venue.length > 200) {
      return { ok: false, error: '新演出請揀選或填寫場地（最多 200 字）。' }
    }
    if (artist.length > 200) {
      return { ok: false, error: '歌手 / 單位太長（最多 200 字）。' }
    }
    if (!(posterFile instanceof File) || posterFile.size === 0) {
      return { ok: false, error: '新演出請上傳封面海報。' }
    }

    const poster = await uploadImage(posterFile, 'posters')
    if ('error' in poster) return { ok: false, error: poster.error }
    uploadedUrls.push(poster.url)

    const seatMap = await uploadImage(seatMapFile, 'seatmaps')
    if ('error' in seatMap) {
      await removeImages(uploadedUrls)
      return { ok: false, error: seatMap.error }
    }
    uploadedUrls.push(seatMap.url)

    const { data: insertedEvent, error: insertEventError } = await supabase
      .from('events')
      .insert({
        title: showTitle,
        artist,
        venue,
        date_range: '',
        category,
        poster_url: poster.url,
        seat_map_url: seatMap.url,
      })
      .select('id, title')
      .single()

    if (insertEventError) {
      await removeImages(uploadedUrls)
      if (insertEventError.code === '23505') {
        const { data: retryEvents } = await supabase.from('events').select('id, title')
        const existing = (retryEvents ?? []).find((e) => normalizeShowTitle(e.title) === normTarget)
        if (existing) {
          resolvedEventId = existing.id
          resolvedEventTitle = existing.title
        } else {
          return { ok: false, error: '建立演出時發生衝突，請再試一次。' }
        }
      } else {
        return { ok: false, error: '建立新演出失敗，請稍後再試。' }
      }
    } else if (insertedEvent) {
      resolvedEventId = insertedEvent.id
      resolvedEventTitle = insertedEvent.title
      createdNewShow = true
      newlyCreatedEventId = insertedEvent.id
    }
  }

  const rowsToInsert = validatedRows.map((row) => ({
    event_id: resolvedEventId,
    ...row,
  }))

  const { error: ticketError } = await supabase.from('tickets').insert(rowsToInsert)

  if (ticketError) {
    if (newlyCreatedEventId) {
      await supabase.from('events').delete().eq('id', newlyCreatedEventId)
      await removeImages(uploadedUrls)
    }
    return { ok: false, error: '批量上架門票失敗，請稍後再試。' }
  }

  refresh()
  return {
    ok: true,
    eventId: resolvedEventId,
    eventTitle: resolvedEventTitle,
    createdNewShow,
    addedCount: rowsToInsert.length,
    submittedAt: Date.now(),
  }
}

export async function batchUpdateTickets(updates: BatchTicketUpdate[]): Promise<ActionResult> {
  await requireAdmin()
  if (!Array.isArray(updates) || updates.length === 0) return { ok: true }
  if (updates.length > 100) return { ok: false, error: '一次最多儲存 100 組門票修改。' }

  const normalized: {
    id: string
    patch: Record<string, unknown>
  }[] = []

  for (const u of updates) {
    if (!UUID_RE.test(u.id)) return { ok: false, error: '門票 ID 無效。' }
    const session = parseSession(u.session_day)
    const section = (u.section ?? '').trim()
    const seatNote = (u.seat_note ?? '').trim()
    const price = parsePrice(u.price)
    const quantity = Number(u.quantity)

    if (!session) return { ok: false, error: '有門票嘅演出日期無效。' }
    if (section.length < 1 || section.length > 500) return { ok: false, error: '區域 / 票面價唔可以留空。' }
    if (seatNote.length > 2000) return { ok: false, error: '座位詳情太長（最多 2000 字）。' }
    if (!TICKET_TYPES.includes(u.ticket_type)) return { ok: false, error: '門票類型無效。' }
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 999) return { ok: false, error: '張數要喺 0 至 999 之間。' }
    if (price === null) return { ok: false, error: '單張價錢無效。' }
    if (!TICKET_STATUSES.includes(u.status)) return { ok: false, error: '門票狀態無效。' }

    const patch: Record<string, unknown> = {
      session_date: session,
      section,
      seat_note: seatNote,
      ticket_type: u.ticket_type,
      price,
      status: quantity === 0 ? 'sold' : u.status,
    }
    if (quantity > 0) {
      patch.quantity = quantity
    }
    normalized.push({ id: u.id, patch })
  }

  const supabase = getServiceClient()
  for (const item of normalized) {
    const { error } = await supabase.from('tickets').update(item.patch).eq('id', item.id)
    if (error) return { ok: false, error: '部分門票更新失敗，請稍後再試。' }
  }

  refresh()
  return { ok: true }
}

export async function createTicket(_prev: TicketActionResult, formData: FormData): Promise<TicketActionResult> {
  await requireAdmin()
  const selectedEventId = str(formData, 'event_id')
  const showTitle = cleanShowTitle(str(formData, 'show_title'))
  const sessionDay = str(formData, 'session_day')
  const rawSession = str(formData, 'session_date')
  const session = parseSession(sessionDay || rawSession)
  const section = str(formData, 'section')
  const seatNote = str(formData, 'seat_note')
  const ticketType = (str(formData, 'ticket_type') || 'physical') as TicketType
  const quantity = Number(str(formData, 'quantity'))
  const price = parsePrice(str(formData, 'price'))

  if (showTitle.length < 1 || showTitle.length > 200) {
    return { ok: false, error: '請揀選現有演出，或直接輸入新演出名稱（最多 200 字）。' }
  }
  if (!session) return { ok: false, error: '請喺日期表揀選有效嘅演出日期。' }
  if (section.length < 1 || section.length > 500) return { ok: false, error: '請填寫區域 / 票價等級。' }
  if (seatNote.length > 2000) return { ok: false, error: '座位詳情太長（最多 2000 字）。' }
  if (!TICKET_TYPES.includes(ticketType)) return { ok: false, error: '請選擇門票類型。' }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) return { ok: false, error: '張數要喺 1 至 999 之間。' }
  if (price === null) return { ok: false, error: '請填寫有效單張價錢。' }

  const supabase = getServiceClient()
  const { data: allEvents, error: eventsError } = await supabase
    .from('events')
    .select('id, title, poster_url, created_at')
    .order('created_at', { ascending: true })

  if (eventsError) return { ok: false, error: '讀取現有演出失敗，請稍後再試。' }

  const normTarget = normalizeShowTitle(showTitle)
  const eventRows = (allEvents ?? []) as { id: string; title: string; poster_url: string | null; created_at: string }[]

  // Match explicitly selected event only if its title still matches; otherwise auto-match by normalized title.
  let matchedEvent =
    UUID_RE.test(selectedEventId)
      ? eventRows.find((e) => e.id === selectedEventId && normalizeShowTitle(e.title) === normTarget)
      : undefined
  if (!matchedEvent) {
    const sameTitleEvents = eventRows.filter((e) => normalizeShowTitle(e.title) === normTarget)
    matchedEvent = sameTitleEvents.find((e) => !!e.poster_url) ?? sameTitleEvents[0]
  }

  let resolvedEventId = matchedEvent?.id ?? ''
  let resolvedEventTitle = matchedEvent?.title ?? showTitle
  let createdNewShow = false
  let newlyCreatedEventId: string | null = null
  const uploadedUrls: (string | null)[] = []

  if (!matchedEvent) {
    const venue = str(formData, 'venue')
    const artist = str(formData, 'artist')
    const rawCategory = str(formData, 'category')
    const category: EventCategory = EVENT_CATEGORIES.includes(rawCategory as EventCategory)
      ? (rawCategory as EventCategory)
      : 'concert'
    const posterFile = formData.get('poster')
    const seatMapFile = formData.get('seat_map')

    if (venue.length < 1 || venue.length > 200) {
      return { ok: false, error: '新演出請填寫場地（最多 200 字）。' }
    }
    if (artist.length > 200) {
      return { ok: false, error: '歌手 / 單位太長（最多 200 字）。' }
    }
    if (!(posterFile instanceof File) || posterFile.size === 0) {
      return { ok: false, error: '新演出請上傳封面海報。' }
    }

    const poster = await uploadImage(posterFile, 'posters')
    if ('error' in poster) return { ok: false, error: poster.error }
    uploadedUrls.push(poster.url)

    const seatMap = await uploadImage(seatMapFile, 'seatmaps')
    if ('error' in seatMap) {
      await removeImages(uploadedUrls)
      return { ok: false, error: seatMap.error }
    }
    uploadedUrls.push(seatMap.url)

    const { data: insertedEvent, error: insertEventError } = await supabase
      .from('events')
      .insert({
        title: showTitle,
        artist,
        venue,
        date_range: '',
        category,
        poster_url: poster.url,
        seat_map_url: seatMap.url,
      })
      .select('id, title')
      .single()

    if (insertEventError) {
      await removeImages(uploadedUrls)
      if (insertEventError.code === '23505') {
        // Concurrent creation of the same show: reuse the existing show cleanly.
        const { data: retryEvents } = await supabase.from('events').select('id, title')
        const existing = (retryEvents ?? []).find((e) => normalizeShowTitle(e.title) === normTarget)
        if (existing) {
          resolvedEventId = existing.id
          resolvedEventTitle = existing.title
        } else {
          return { ok: false, error: '建立演出時發生衝突，請再試一次。' }
        }
      } else {
        return { ok: false, error: '建立新演出失敗，請稍後再試。' }
      }
    } else if (insertedEvent) {
      resolvedEventId = insertedEvent.id
      resolvedEventTitle = insertedEvent.title
      createdNewShow = true
      newlyCreatedEventId = insertedEvent.id
    }
  }

  const { error: ticketError } = await supabase.from('tickets').insert({
    event_id: resolvedEventId,
    session_date: session,
    section,
    seat_note: seatNote,
    ticket_type: ticketType,
    quantity,
    price,
    status: 'available',
  })

  if (ticketError) {
    if (newlyCreatedEventId) {
      await supabase.from('events').delete().eq('id', newlyCreatedEventId)
      await removeImages(uploadedUrls)
    }
    return { ok: false, error: '新增門票失敗，請稍後再試。' }
  }

  refresh()
  return {
    ok: true,
    eventId: resolvedEventId,
    eventTitle: resolvedEventTitle,
    createdNewShow,
    submittedAt: Date.now(),
  }
}

export async function updateTicketPrice(id: string, rawPrice: string): Promise<ActionResult> {
  await requireAdmin()
  const price = parsePrice(rawPrice)
  if (!UUID_RE.test(id) || price === null) return { ok: false, error: '價錢無效。' }
  const { error } = await getServiceClient().from('tickets').update({ price }).eq('id', id)
  if (error) return { ok: false, error: '更新價錢失敗。' }
  refresh()
  return { ok: true }
}

export async function updateTicketQuantity(id: string, rawQuantity: string): Promise<ActionResult> {
  await requireAdmin()
  const quantity = Number(rawQuantity)
  if (!UUID_RE.test(id) || !Number.isInteger(quantity) || quantity < 0 || quantity > 999) {
    return { ok: false, error: '張數要喺 0 至 999 之間。' }
  }
  const supabase = getServiceClient()
  if (quantity === 0) {
    const { error } = await supabase.from('tickets').update({ status: 'sold' }).eq('id', id)
    if (error) return { ok: false, error: '更新張數失敗。' }
  } else {
    const { data: existing } = await supabase.from('tickets').select('status').eq('id', id).maybeSingle()
    const fields: Record<string, unknown> = { quantity }
    if (existing?.status === 'sold') fields.status = 'available'
    const { error } = await supabase.from('tickets').update(fields).eq('id', id)
    if (error) return { ok: false, error: '更新張數失敗。' }
  }
  refresh()
  return { ok: true }
}

export async function updateTicketStatus(id: string, status: TicketStatus): Promise<ActionResult> {
  await requireAdmin()
  if (!UUID_RE.test(id) || !TICKET_STATUSES.includes(status)) return { ok: false, error: '狀態無效。' }
  const { error } = await getServiceClient().from('tickets').update({ status }).eq('id', id)
  if (error) return { ok: false, error: '更新狀態失敗。' }
  refresh()
  return { ok: true }
}

export async function deleteTicket(id: string): Promise<ActionResult> {
  await requireAdmin()
  if (!UUID_RE.test(id)) return { ok: false, error: '門票無效。' }
  const { error } = await getServiceClient().from('tickets').delete().eq('id', id)
  if (error) return { ok: false, error: '刪除失敗。' }
  refresh()
  return { ok: true }
}

/* ---------- Orders ---------- */

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<ActionResult> {
  await requireAdmin()
  if (!UUID_RE.test(id) || !ORDER_STATUSES.includes(status)) return { ok: false, error: '狀態無效。' }
  const { error } = await getServiceClient().from('orders').update({ status }).eq('id', id)
  if (error) return { ok: false, error: '更新訂單失敗。' }
  revalidatePath('/admin')
  return { ok: true }
}

/* ---------- Offers ---------- */

export async function acceptOffer(id: string, rawAcceptedPrice: string, adminNote = ''): Promise<ActionResult> {
  await requireAdmin()
  const acceptedPrice = parsePrice(rawAcceptedPrice)
  const note = adminNote.trim()
  if (!UUID_RE.test(id)) return { ok: false, error: '出價資料無效。' }
  if (acceptedPrice === null || acceptedPrice <= 0) return { ok: false, error: '請輸入有效嘅單張接受價錢。' }
  if (note.length > 300) return { ok: false, error: '留言太長（最多 300 字）。' }

  const { data, error } = await getServiceClient()
    .from('offers')
    .update({
      accepted_price: acceptedPrice,
      admin_note: note,
      status: 'accepted',
      accepted_at: new Date().toISOString(),
    })
    .eq('id', id)
    .in('status', ['pending', 'accepted'])
    .select('token')
    .maybeSingle()

  if (error) return { ok: false, error: '接受出價失敗，請再試。' }
  if (!data) return { ok: false, error: '呢個出價已經完成落單或已失效。' }

  revalidatePath('/admin')
  if (data.token) revalidatePath(`/offer/${data.token}`)
  return { ok: true }
}

export async function rejectOffer(id: string): Promise<ActionResult> {
  await requireAdmin()
  if (!UUID_RE.test(id)) return { ok: false, error: '出價資料無效。' }
  const { data, error } = await getServiceClient()
    .from('offers')
    .update({ status: 'rejected' })
    .eq('id', id)
    .in('status', ['pending', 'accepted'])
    .select('token')
    .maybeSingle()

  if (error) return { ok: false, error: '操作失敗，請再試。' }
  revalidatePath('/admin')
  if (data?.token) revalidatePath(`/offer/${data.token}`)
  return { ok: true }
}

export async function cancelOffer(id: string): Promise<ActionResult> {
  await requireAdmin()
  if (!UUID_RE.test(id)) return { ok: false, error: '出價資料無效。' }
  const { data, error } = await getServiceClient()
    .from('offers')
    .update({ status: 'cancelled' })
    .eq('id', id)
    .eq('status', 'accepted')
    .select('token')
    .maybeSingle()

  if (error) return { ok: false, error: '撤銷付款連結失敗。' }
  revalidatePath('/admin')
  if (data?.token) revalidatePath(`/offer/${data.token}`)
  return { ok: true }
}
