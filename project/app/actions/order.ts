'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { getServiceClient } from '@/lib/supabase/service'
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  UUID_RE,
  imageExtension,
  type DeliveryMethod,
  type PaymentMethod,
} from '@/lib/shop'

export type OrderState =
  | { ok: false; error?: string }
  | {
      ok: true
      orderId: string
      eventTitle: string
      sessionDate: string
      section: string
      quantity: number
      total: number
      deliveryMethod: DeliveryMethod
      details: string
    }

function text(formData: FormData, key: string) {
  const v = formData.get(key)
  return typeof v === 'string' ? v.trim() : ''
}

export async function createOrder(_prev: OrderState, formData: FormData): Promise<OrderState> {
  const ticketId = text(formData, 'ticketId')
  const requestedQty = Number(text(formData, 'quantity') || '1')
  const name = text(formData, 'customerName')
  const phone = text(formData, 'customerPhone').replace(/[\s-]/g, '')
  const delivery = text(formData, 'deliveryMethod') as DeliveryMethod
  const payment = text(formData, 'paymentMethod') as PaymentMethod
  const details = text(formData, 'details')
  const receipt = formData.get('receipt')

  if (!UUID_RE.test(ticketId)) return { ok: false, error: '門票資料無效，請返回重新揀選。' }
  if (!Number.isInteger(requestedQty) || requestedQty < 1 || requestedQty > 999) {
    return { ok: false, error: '請選擇有效嘅購買張數。' }
  }
  if (name.length < 1 || name.length > 50) return { ok: false, error: '請填寫姓名（最多 50 字）。' }
  if (!/^(\+?852)?[4-9]\d{7}$/.test(phone)) return { ok: false, error: '請填寫有效嘅香港 WhatsApp 電話（8 位數字）。' }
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
    if (!ALLOWED_IMAGE_TYPES.includes(receipt.type)) return { ok: false, error: '入數紙只接受 JPG、PNG、WEBP 或 GIF 圖片。' }
    if (receipt.size > MAX_IMAGE_BYTES) return { ok: false, error: '入數紙圖片唔可以大過 5MB。' }
    file = receipt
  }

  const supabase = getServiceClient()

  // Atomically deduct the requested quantity using compare-and-swap (CAS) so concurrent buyers cannot oversell.
  let claimed: {
    id: string
    event_id: string
    session_date: string
    section: string
    quantity: number
    price: number
    events: unknown
  } | null = null
  let isPartial = false

  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: current, error: readError } = await supabase
      .from('tickets')
      .select('id, event_id, session_date, section, quantity, price, status')
      .eq('id', ticketId)
      .maybeSingle()

    if (readError) {
      console.error('[order] read failed', readError.message)
      return { ok: false, error: '系統暫時繁忙，請稍後再試。' }
    }
    if (!current || current.status !== 'available') {
      return { ok: false, error: '唔好意思，呢組門票啱啱已被預訂或售出。' }
    }

    const currentQty = Number(current.quantity)
    if (requestedQty > currentQty) {
      return { ok: false, error: `庫存不足，呢組門票目前只剩餘 ${currentQty} 張，請重新選擇張數。` }
    }

    isPartial = requestedQty < currentQty
    const nextPatch = isPartial
      ? { quantity: currentQty - requestedQty, status: 'available' }
      : { status: 'reserved' }

    const { data: updated, error: updateError } = await supabase
      .from('tickets')
      .update(nextPatch)
      .eq('id', ticketId)
      .eq('status', 'available')
      .eq('quantity', currentQty)
      .select('id, event_id, session_date, section, quantity, price, events(title)')
      .maybeSingle()

    if (updateError) {
      console.error('[order] reserve failed', updateError.message)
      return { ok: false, error: '系統暫時繁忙，請稍後再試。' }
    }
    if (updated) {
      claimed = updated
      break
    }
  }

  if (!claimed) {
    return { ok: false, error: '呢組門票啱啱有人搶先落單，請重新整理頁面確認剩餘張數。' }
  }

  const release = async () => {
    if (!isPartial) {
      await supabase.from('tickets').update({ status: 'available' }).eq('id', ticketId).eq('status', 'reserved')
      return
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: cur } = await supabase.from('tickets').select('quantity, status').eq('id', ticketId).maybeSingle()
      if (!cur) return
      const curQty = Number(cur.quantity)
      const patch =
        cur.status === 'available'
          ? { quantity: curQty + requestedQty, status: 'available' }
          : { quantity: requestedQty, status: 'available' }
      const { data: ok } = await supabase
        .from('tickets')
        .update(patch)
        .eq('id', ticketId)
        .eq('quantity', curQty)
        .eq('status', cur.status)
        .select('id')
        .maybeSingle()
      if (ok) return
    }
  }

  const eventRel = claimed.events as unknown as { title: string } | null
  const eventTitle = eventRel?.title ?? ''
  const quantity = requestedQty
  const total = Math.round(Number(claimed.price) * quantity * 100) / 100

  let receiptPath: string | null = null
  if (file) {
    receiptPath = `${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${imageExtension(file.type)}`
    const { error: uploadError } = await supabase.storage
      .from('receipts')
      .upload(receiptPath, file, { contentType: file.type, upsert: false })
    if (uploadError) {
      console.error('[order] receipt upload failed', uploadError.message)
      await release()
      return { ok: false, error: '入數紙上傳失敗，請再試一次。' }
    }
  }

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert({
      ticket_id: ticketId,
      event_title: eventTitle,
      session_date: claimed.session_date,
      section: claimed.section,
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
    console.error('[order] insert failed', orderError?.message)
    await release()
    if (receiptPath) await supabase.storage.from('receipts').remove([receiptPath])
    return { ok: false, error: '落單失敗，請稍後再試。' }
  }

  revalidatePath('/')
  revalidatePath(`/event/${claimed.event_id}`)
  revalidatePath('/checkout')

  return {
    ok: true,
    orderId: order.id as string,
    eventTitle,
    sessionDate: claimed.session_date as string,
    section: claimed.section as string,
    quantity,
    total,
    deliveryMethod: delivery,
    details,
  }
}
