export const SHOP_NAME = 'hkticket'
export const OWNER_WHATSAPP = '51990757'
export const OWNER_FPS = '51990757'

export type TicketStatus = 'available' | 'reserved' | 'sold'
export type TicketType = 'physical' | 'electronic'
export type EventCategory = 'concert' | 'festival' | 'sports' | 'other'
export type OrderStatus = 'pending' | 'paid' | 'completed'
export type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'paid' | 'cancelled'
export type DeliveryMethod = 'meetup' | 'sf'
export type PaymentMethod = 'fps' | 'payme' | 'cash'

export type ShowEvent = {
  id: string
  title: string
  artist: string
  venue: string
  date_range: string
  category: EventCategory
  poster_url: string | null
  seat_map_url: string | null
  created_at: string
}

export type Ticket = {
  id: string
  event_id: string
  session_date: string
  section: string
  seat_note: string
  ticket_type: TicketType
  quantity: number
  price: number
  status: TicketStatus
  created_at: string
}

export type Order = {
  id: string
  ticket_id: string | null
  event_title: string | null
  session_date: string | null
  section: string | null
  quantity: number | null
  total_amount: number | null
  customer_name: string
  customer_phone: string
  delivery_method: DeliveryMethod
  payment_method: PaymentMethod
  meetup_details: string
  payment_proof_url: string | null
  status: OrderStatus
  created_at: string
}

export type Offer = {
  id: string
  token: string
  ticket_id: string | null
  event_id: string | null
  event_title: string
  session_date: string | null
  section: string
  seat_note: string
  ticket_type: TicketType
  original_price: number
  offered_price: number
  accepted_price: number | null
  quantity: number
  customer_name: string
  customer_phone: string
  customer_note: string
  admin_note: string
  status: OfferStatus
  order_id: string | null
  accepted_at: string | null
  created_at: string
}

export const TICKET_STATUSES: TicketStatus[] = ['available', 'reserved', 'sold']
export const ORDER_STATUSES: OrderStatus[] = ['pending', 'paid', 'completed']
export const EVENT_CATEGORIES: EventCategory[] = ['concert', 'festival', 'sports', 'other']
export const TICKET_TYPES: TicketType[] = ['physical', 'electronic']

export const HK_CONCERT_VENUES = [
  '啟德主場館（Kai Tak Stadium）',
  '啟德體藝館（Kai Tak Arena）',
  '香港體育館（紅館）',
  '亞洲國際博覽館 Arena（亞博）',
  '亞洲國際博覽館 Runway 11 / 10號展館',
  '中環海濱活動空間',
  '西九文化區 竹翠公園（AXA 安盛創夢館）',
  '灣仔會議展覽中心（會展 Hall 5BC）',
  '伊利沙伯體育館（伊館）',
  '旺角麥花臣場館',
] as const

export function getVenueSeatChips(venue: string): string[] {
  const v = venue || ''
  if (v.includes('紅館') || v.includes('香港體育館')) {
    return ['紅閘', '黃閘', '綠閘', '藍閘', '握手位', '山頂', '連位']
  }
  if (v.includes('啟德')) {
    return ['企位 Standing', 'VIP', 'Block ', '內場', '看台', '連位']
  }
  if (v.includes('亞博') || v.includes('博覽館')) {
    return ['企位', 'Block A', 'Block B', 'Block C', '樓座', '連位']
  }
  if (v.includes('海濱') || v.includes('竹翠') || v.includes('西九')) {
    return ['VIP 企位', 'GA 企位', 'Zone A', 'Zone B', '前排']
  }
  if (v.includes('會展') || v.includes('伊館') || v.includes('伊利沙伯') || v.includes('麥花臣')) {
    return ['VIP', 'A區', 'B區', '前排', '連位']
  }
  return ['紅閘', '黃閘', 'VIP', '企位', 'Block ', '前排', '連位']
}

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  available: '現貨',
  reserved: 'Hold 貨中',
  sold: '已售出',
}

export const TICKET_TYPE_LABEL: Record<TicketType, string> = {
  physical: '實體飛',
  electronic: '電子飛',
}

export const CATEGORY_LABEL: Record<EventCategory, string> = {
  concert: '演唱會',
  festival: '音樂節',
  sports: '體育',
  other: '其他',
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: '待確認',
  paid: '已收款',
  completed: '已完成',
}

export const OFFER_STATUS_LABEL: Record<OfferStatus, string> = {
  pending: '待處理',
  accepted: '已接受（待付款）',
  rejected: '已拒絕',
  paid: '已落單',
  cancelled: '已取消',
}

export const DELIVERY_LABEL: Record<DeliveryMethod, string> = {
  meetup: '地鐵面交',
  sf: '順豐到付',
}

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  fps: 'FPS 轉數快',
  payme: 'PayMe',
  cash: '面交現金 / 現場過數',
}

export function formatPrice(value: number | string) {
  const n = Number(value)
  return `HK$${n.toLocaleString('en-HK', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}

const HK_TZ = 'Asia/Hong_Kong'

export function formatSession(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('zh-HK', {
    timeZone: HK_TZ,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
  })
}

export function sessionDayKey(iso: string) {
  return new Date(iso).toLocaleDateString('en-CA', { timeZone: HK_TZ })
}

export function formatSessionDay(iso: string) {
  return new Date(iso).toLocaleDateString('zh-HK', { timeZone: HK_TZ, month: 'numeric', day: 'numeric', weekday: 'short' })
}

export function cleanShowTitle(title: string) {
  return title.trim().replace(/\s+/g, ' ')
}

export function normalizeShowTitle(title: string) {
  return cleanShowTitle(title).toLowerCase()
}

function hkDateParts(iso: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: HK_TZ,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(iso))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return { year: get('year'), month: get('month'), day: get('day') }
}

/** Formats a clean HK-timezone date range from a show's ticket session dates. */
export function formatTicketDateRange(sessionDates: string[]) {
  if (sessionDates.length === 0) return ''
  const byDay = new Map<string, string>()
  for (const iso of sessionDates) {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) continue
    const key = sessionDayKey(iso)
    if (!byDay.has(key)) byDay.set(key, iso)
  }
  const sorted = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b))
  if (sorted.length === 0) return ''
  if (sorted.length === 1) {
    return new Date(sorted[0][1]).toLocaleDateString('zh-HK', {
      timeZone: HK_TZ,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      weekday: 'short',
    })
  }
  const first = hkDateParts(sorted[0][1])
  const last = hkDateParts(sorted[sorted.length - 1][1])
  if (first.year === last.year) {
    return `${first.year}年${first.month}月${first.day}日 – ${last.month}月${last.day}日`
  }
  return `${first.year}年${first.month}月${first.day}日 – ${last.year}年${last.month}月${last.day}日`
}

/** Converts a stored timestamp to the `YYYY-MM-DDTHH:mm` value of a datetime-local input in HK time. */
export function toHKInputValue(iso: string) {
  const d = new Date(new Date(iso).getTime() + 8 * 3600 * 1000)
  return d.toISOString().slice(0, 16)
}

export function toHKDateValue(iso: string) {
  return toHKInputValue(iso).slice(0, 10)
}

/** Formats `YYYY-MM-DD` start (and optional end) date strings into a readable Cantonese date range. */
export function formatDateRangeFromYMD(startYmd: string, endYmd?: string) {
  const parse = (ymd: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd)
    if (!m) return null
    return { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]) }
  }
  const s = parse(startYmd)
  if (!s) return ''
  const e = endYmd ? parse(endYmd) : null
  if (!e || endYmd === startYmd) {
    return `${s.y}年${s.mo}月${s.d}日`
  }
  if (s.y === e.y) {
    return `${s.y}年${s.mo}月${s.d}日 – ${e.mo}月${e.d}日`
  }
  return `${s.y}年${s.mo}月${s.d}日 – ${e.y}年${e.mo}月${e.d}日`
}

export function shortOrderId(id: string) {
  return id.slice(0, 8).toUpperCase()
}

export function toWhatsAppNumber(phone: string) {
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 8) return `852${digits}`
  return digits
}

export function whatsappLink(phone: string, text?: string) {
  const base = `https://wa.me/${toWhatsAppNumber(phone)}`
  return text ? `${base}?text=${encodeURIComponent(text)}` : base
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const OFFER_TOKEN_RE = /^[0-9a-f]{32}$/i

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export function imageExtension(type: string) {
  return { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[type] ?? 'bin'
}
