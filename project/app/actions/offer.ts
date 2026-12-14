'use server'

import { randomBytes, randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { getServiceClient } from '@/lib/supabase/service'
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  OFFER_TOKEN_RE,
  UUID_RE,
  formatPrice,
  imageExtension,
  type DeliveryMethod,
  type Offer,
  type PaymentMethod,
} from '@/lib/shop'
import type { OrderState } from './order'

export type OfferSubmitState =
  | { ok: false; error?: string }
  | {
      ok: true
      offerId: string
      eventTitle: string
      sessionDate: string
      section: string
      quantity: number
      offeredPrice: number
      originalPrice: number
      total: number
      customerName: string
      customerNote: string
    }

function text(formData: FormData, key: string) {
  const v = formData.get(key)
  return typeof v === 'string' ? v.trim() : ''
}

function parseOfferPrice(raw: string) {
  const n = Number(raw)
  if (raw === '' || !Number.isFinite(n) || n <= 0 || n > 9_999_999) return null
  return Math.round(n * 100) / 100
}

export async function submitOffer(_prev: OfferSubmitState, formData: FormData): Promise<OfferSubmitState> {
  const ticketId = text(formData, 'ticketId')
  const quantity = Number(text(formData, 'quantity') || '1')
  const offeredPrice = parseOfferPrice(text(formData, 'offeredPrice'))
  const name = text(formData, 'customerName')
  const phone = text(formData, 'customerPhone').replace(/[\s-]/g, '')
  const note = text(formData, 'customerNote')

  if (!UUID_RE.test(ticketId)) return { ok: false, error: '門票資料無效，請重新整理頁面再試。' }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
    return { ok: false, error: '請選擇有效嘅張數。' }
  }
  if (offeredPrice === null) return { ok: false, error: '請輸入有效嘅單張出價金額。' }
  if (name.length < 1 || name.length > 50) return { ok: false, error: '請填寫姓名（最多 50 字）。' }
  if (!/^(\+?852)?[4-9]\d{7}$/.test(phone)) {
    return { ok: false, error: '請填寫有效嘅香港 WhatsApp 電話（8 位數字）。' }
  }
  if (note.length > 300) return { ok: false, error: '備註太長（最多 300 字）。' }

  const supabase = getServiceClient()
  const { data: ticket, error: ticketError } = await supabase
    .from('tickets')
    .select('id, event_id, session_date, section, seat_note, ticket_type, quantity, price, status, events(id, title)')
    .eq('id', ticketId)
    .maybeSingle()

  if (ticketError) {
    console.error('[offer] read ticket failed', ticketError.message)
    return { ok: false, error: '系統暫時繁忙，請稍後再試。' }
  }
  if (!ticket || ticket.status !== 'available') {
    return { ok: false, error: '唔好意思，呢組門票啱啱已被預訂或售出。' }
  }

  const availableQty = Number(ticket.quantity)
  if (quantity > availableQty) {
    return { ok: false, error: `呢組門票目前只剩餘 ${availableQty} 張，請重新揀選張數。` }
  }

  const eventRel = ticket.events as unknown as { id: string; title: string } | null
  const eventTitle = eventRel?.title ?? ''
  const originalPrice = Number(ticket.price)
  const token = randomBytes(16).toString('hex')

  const { data: created, error: insertError } = await supabase
    .from('offers')
    .insert({
      token,
      ticket_id: ticket.id,
      event_id: ticket.event_id,
      event_title: eventTitle,
      session_date: ticket.session_date,
      section: ticket.section,
      seat_note: ticket.seat_note ?? '',
      ticket_type: ticket.ticket_type,
      original_price: originalPrice,
      offered_price: offeredPrice,
      quantity,
      customer_name: name,
      customer_phone: phone,
      customer_note: note,
      status: 'pending',
    })
    .select('id')
    .single()

  if (insertError || !created) {
    console.error('[offer] insert failed', insertError?.message)
    return { ok: false, error: '提交出價失敗，請稍後再試。' }
  }

  revalidatePath('/admin')

  const total = Math.round(offeredPrice * quantity * 100) / 100
  return {
    ok: true,
    offerId: created.id as string,
    eventTitle,
    sessionDate: ticket.session_date as string,
    section: ticket.section as string,
    quantity,
    offeredPrice,
    originalPrice,
    total,
    customerName: name,
    customerNote: note,
  }
}

export async function completeOfferOrder(_prev: OrderState, formData: FormData): Promise<OrderState> {
  const token = text(formData, 'token')
  const name = text(formData, 'customerName')
  const phone = text(formData, 'customerPhone').replace(/[\s-]/g, '')
  const delivery = text(formData, 'deliveryMethod') as DeliveryMethod
  const payment = text(formData, 'paymentMethod') as PaymentMethod
  const details = text(formData, 'details')
  const receipt = formData.get('receipt')

  if (!OFFER_TOKEN_RE.test(token)) return { ok: false, error: '付款連結無效。' }
  if (name.length < 1 || name.length > 50) return { ok: false, error: '請填寫姓名（最多 50 字）。' }
  if (!/^(\+?852)?[4-9]\d{7}$/.test(phone)) {
    return { ok: false, error: '請填寫有效嘅香港 WhatsApp 電話（8 位數字）。' }
  }
  if (delivery !== 'meetup' && delivery !== 'sf') return { ok: false, error: '請選擇交收方式。' }
  if (!['fps', 'payme', 'cash'].includes(payment)) return { ok: false, error: '請選擇付款方式。' }
  if (details.length < 2 || details.length > 300) {
    return {
      ok: false,
      error: delivery === 'meetup' ? '請填寫首選地鐵站同方便時間。' : '請填寫順豐站 / 智能櫃地址。',
    }
  }

  const needsReceipt = payment === 'fps' || payment === 'payme'
  let file: File | null = null
  if (needsReceipt) {
    if (!(receipt instanceof File) || receipt.size === 0) return { ok: false, error: '請上傳入數紙截圖。' }
    if (!ALLOWED_IMAGE_TYPES.includes(receipt.type)) {
      return { ok: false, error: '入數紙只接受 JPG、PNG、WEBP 或 GIF 圖片。' }
    }
    if (receipt.size > MAX_IMAGE_BYTES) return { ok: false, error: '入數紙圖片唔可以大過 5MB。' }
    file = receipt
  }

  const supabase = getServiceClient()

  // Atomically claim the accepted offer so the same payment link cannot be submitted twice.
  const { data: claimedOffer, error: offerClaimError } = await supabase
    .from('offers')
    .update({ status: 'paid' })
    .eq('token', token)
    .eq('status', 'accepted')
    .select('*')
    .maybeSingle()

  if (offerClaimError) {
    console.error('[offer-order] claim offer failed', offerClaimError.message)
    return { ok: false, error: '系統暫時繁忙，請稍後再試。' }
  }
  if (!claimedOffer) {
    return { ok: false, error: '呢條專屬付款連結已經使用、取消或尚未生效，請重新整理頁面確認。' }
  }

  const offer = claimedOffer as Offer
  const unitPrice = Number(offer.accepted_price ?? offer.offered_price)
  const quantity = Number(offer.quantity)
  if (!Number.isFinite(unitPrice) || unitPrice <= 0 || !Number.isInteger(quantity) || quantity < 1) {
    await supabase.from('offers').update({ status: 'accepted' }).eq('id', offer.id).eq('status', 'paid')
    return { ok: false, error: '議定價格資料無效，請聯絡店主確認。' }
  }

  const releaseOffer = async () => {
    await supabase.from('offers').update({ status: 'accepted' }).eq('id', offer.id).eq('status', 'paid')
  }

  // Atomically deduct the agreed quantity from live ticket inventory via CAS if linked to a ticket.
  let deductedTicket = false
  let isPartial = false
  if (offer.ticket_id) {
    let ticketClaimed = false
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: current, error: readErr } = await supabase
        .from('tickets')
        .select('id, quantity, status')
        .eq('id', offer.ticket_id)
        .maybeSingle()

      if (readErr) {
        await releaseOffer()
        return { ok: false, error: '系統暫時繁忙，請稍後再試。' }
      }
      if (!current || current.status !== 'available') {
        await releaseOffer()
        return { ok: false, error: '唔好意思，呢組門票啱啱已售出或被預訂，請 WhatsApp 聯絡店主查詢。' }
      }
      const currentQty = Number(current.quantity)
      if (quantity > currentQty) {
        await releaseOffer()
        return {
          ok: false,
          error: `唔好意思，呢組門票目前只剩餘 ${currentQty} 張（少於議定嘅 ${quantity} 張），請 WhatsApp 聯絡店主處理。`,
        }
      }

      isPartial = quantity < currentQty
      const nextPatch = isPartial
        ? { quantity: currentQty - quantity, status: 'available' }
        : { status: 'reserved' }

      const { data: updated, error: updateErr } = await supabase
        .from('tickets')
        .update(nextPatch)
        .eq('id', offer.ticket_id)
        .eq('status', 'available')
        .eq('quantity', currentQty)
        .select('id')
        .maybeSingle()

      if (updateErr) {
        await releaseOffer()
        return { ok: false, error: '系統暫時繁忙，請稍後再試。' }
      }
      if (updated) {
        ticketClaimed = true
        deductedTicket = true
        break
      }
    }

    if (!ticketClaimed) {
      await releaseOffer()
      return { ok: false, error: '門票庫存啱啱有變動，請重新整理頁面再試。' }
    }
  }

  const releaseAll = async () => {
    if (deductedTicket && offer.ticket_id) {
      if (!isPartial) {
        await supabase.from('tickets').update({ status: 'available' }).eq('id', offer.ticket_id).eq('status', 'reserved')
      } else {
        for (let attempt = 0; attempt < 3; attempt++) {
          const { data: cur } = await supabase
            .from('tickets')
            .select('quantity, status')
            .eq('id', offer.ticket_id)
            .maybeSingle()
          if (!cur) break
          const curQty = Number(cur.quantity)
          const patch =
            cur.status === 'available'
              ? { quantity: curQty + quantity, status: 'available' }
              : { quantity, status: 'available' }
          const { data: ok } = await supabase
            .from('tickets')
            .update(patch)
            .eq('id', offer.ticket_id)
            .eq('quantity', curQty)
            .eq('status', cur.status)
            .select('id')
            .maybeSingle()
          if (ok) break
        }
      }
    }
    await releaseOffer()
  }

  let receiptPath: string | null = null
  if (file) {
    receiptPath = `${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${imageExtension(file.type)}`
    const { error: uploadError } = await supabase.storage
      .from('receipts')
      .upload(receiptPath, file, { contentType: file.type, upsert: false })
    if (uploadError) {
      console.error('[offer-order] receipt upload failed', uploadError.message)
      await releaseAll()
      return { ok: false, error: '入數紙上傳失敗，請再試一次。' }
    }
  }

  const total = Math.round(unitPrice * quantity * 100) / 100
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert({
      ticket_id: offer.ticket_id,
      event_title: offer.event_title,
      session_date: offer.session_date,
      section: `${offer.section}（議定價 ${formatPrice(unitPrice)}）`,
      quantity,
      total_amount: total,
      customer_name: name,
      customer_phone: phone,
      delivery_method: delivery,
      payment_method: payment,
      meetup_details: details,
      payment_proof_url: receiptPath,
      status: 'pending',
    })
    .select('id')
    .single()

  if (orderError || !order) {
    console.error('[offer-order] insert order failed', orderError?.message)
    await releaseAll()
    if (receiptPath) await supabase.storage.from('receipts').remove([receiptPath])
    return { ok: false, error: '落單失敗，請稍後再試。' }
  }

  await supabase.from('offers').update({ order_id: order.id }).eq('id', offer.id)

  revalidatePath('/')
  if (offer.event_id) revalidatePath(`/event/${offer.event_id}`)
  revalidatePath('/admin')
  revalidatePath(`/offer/${token}`)

  return {
    ok: true,
    orderId: order.id as string,
    eventTitle: offer.event_title,
    sessionDate: offer.session_date ?? '',
    section: offer.section,
    quantity,
    total,
    deliveryMethod: delivery,
    details,
  }
}
