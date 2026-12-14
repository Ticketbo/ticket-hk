'use client'

import { useActionState, useEffect, useState } from 'react'
import { CheckCircle2, Loader2, MessageCircle, Minus, Plus, Tag, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { submitOffer, type OfferSubmitState } from '@/app/actions/offer'
import { OWNER_WHATSAPP, formatPrice, formatSession, whatsappLink, type Ticket } from '@/lib/shop'

export function OfferModal({
  ticket,
  eventTitle,
  onClose,
}: {
  ticket: Ticket
  eventTitle: string
  onClose: () => void
}) {
  const [state, formAction, pending] = useActionState<OfferSubmitState, FormData>(submitOffer, { ok: false })
  const maxQty = Math.max(1, Number(ticket.quantity || 1))
  const [qty, setQty] = useState(1)
  const [offerPrice, setOfferPrice] = useState('')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pending) onClose()
    }
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [onClose, pending])

  const parsedPrice = Number(offerPrice)
  const validPrice = offerPrice.trim() !== '' && Number.isFinite(parsedPrice) && parsedPrice > 0
  const total = validPrice ? Math.round(parsedPrice * qty * 100) / 100 : null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="offer-modal-title"
      onClick={() => !pending && onClose()}
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/70 p-0 sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-card p-5 shadow-2xl sm:rounded-2xl"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="offer-modal-title" className="flex items-center gap-2 text-lg font-bold">
            <Tag className="size-5 text-primary" aria-hidden />
            向店主出價
          </h2>
          <button
            type="button"
            disabled={pending}
            onClick={onClose}
            aria-label="關閉"
            className="flex size-9 items-center justify-center rounded-full hover:bg-muted"
          >
            <X className="size-5" />
          </button>
        </div>

        {state.ok ? (
          <OfferSubmittedView state={state} onClose={onClose} />
        ) : (
          <form action={formAction} className="flex flex-col gap-4">
            <input type="hidden" name="ticketId" value={ticket.id} />
            <input type="hidden" name="quantity" value={qty} />

            {/* Ticket summary */}
            <div className="rounded-xl bg-muted p-3 text-sm">
              {eventTitle && <p className="font-bold">{eventTitle}</p>}
              <p className="font-semibold text-foreground">{ticket.section}</p>
              <p className="text-xs text-muted-foreground">
                {formatSession(ticket.session_date)} · 原標價 {formatPrice(ticket.price)} / 張 · 剩餘 {maxQty} 張
              </p>
              {ticket.seat_note && (
                <p className="mt-1 text-xs whitespace-pre-line text-muted-foreground">{ticket.seat_note}</p>
              )}
            </div>

            {/* Quantity selector */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="offer-qty" className="text-sm font-semibold">
                  想要張數
                </Label>
                <p className="text-xs text-muted-foreground">可選 1 – {maxQty} 張</p>
              </div>
              {maxQty > 1 ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="減少張數"
                    disabled={qty <= 1}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="flex size-9 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:opacity-40"
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <select
                    id="offer-qty"
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="h-9 min-w-18 rounded-lg border border-input bg-background px-2 text-center text-sm font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n} 張
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label="增加張數"
                    disabled={qty >= maxQty}
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    className="flex size-9 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:opacity-40"
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>
              ) : (
                <span className="rounded-lg bg-muted px-3 py-1.5 text-sm font-bold">1 張</span>
              )}
            </div>

            {/* Offered unit price */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="offer-price">
                  你嘅單張出價 (HK$) <span className="text-destructive">*</span>
                </Label>
                <span className="text-xs text-muted-foreground">原標價 {formatPrice(ticket.price)}</span>
              </div>
              <Input
                id="offer-price"
                name="offeredPrice"
                type="number"
                inputMode="decimal"
                min={1}
                step="0.01"
                required
                value={offerPrice}
                onChange={(e) => setOfferPrice(e.target.value)}
                placeholder={`例如：${Math.max(1, Math.round(Number(ticket.price) * 0.9))}`}
                className="h-11 text-base font-semibold"
              />
              {total !== null && (
                <p className="text-xs font-semibold text-success">
                  總出價：{qty} 張 × {formatPrice(parsedPrice)} = {formatPrice(total)}
                </p>
              )}
            </div>

            {/* Contact info */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="offer-name">
                  姓名 <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="offer-name"
                  name="customerName"
                  required
                  maxLength={50}
                  autoComplete="name"
                  placeholder="例如：陳先生"
                  className="h-11"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="offer-phone">
                  WhatsApp 電話 <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="offer-phone"
                  name="customerPhone"
                  type="tel"
                  inputMode="tel"
                  required
                  autoComplete="tel"
                  placeholder="例如：9123 4567"
                  className="h-11"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="offer-note">備註（選填）</Label>
              <Textarea
                id="offer-note"
                name="customerNote"
                rows={2}
                maxLength={300}
                placeholder="例如：可以即時 FPS / 今晚旺角地鐵站面交"
              />
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground">
              提交出價唔需要即時付款。店主同意你嘅出價後，會經 WhatsApp 發送一條專屬付款連結俾你直接俾錢確認。
            </p>

            {state.error && (
              <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                {state.error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-base font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {pending
                ? '提交中…'
                : total !== null
                  ? `提交出價 · 共 ${formatPrice(total)}`
                  : '提交出價'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

function OfferSubmittedView({
  state,
  onClose,
}: {
  state: Extract<OfferSubmitState, { ok: true }>
  onClose: () => void
}) {
  const message = [
    `你好！我喺 hkticket 提交咗一個出價：`,
    `演出：${state.eventTitle}`,
    `日期：${formatSession(state.sessionDate)}`,
    `區域：${state.section}`,
    `張數：${state.quantity} 張`,
    `我嘅出價：${formatPrice(state.offeredPrice)} / 張（共 ${formatPrice(state.total)}）`,
    state.customerNote ? `備註：${state.customerNote}` : '',
    `想問店主接唔接受呢個價？`,
  ]
    .filter(Boolean)
    .join('\n')

  return (
    <div className="flex flex-col items-center gap-4 py-4 text-center">
      <CheckCircle2 className="size-12 text-success" aria-hidden />
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-bold">出價已提交！</h3>
        <p className="text-sm text-muted-foreground">
          店主確認接受後，會經 WhatsApp 發送專屬付款連結俾你直接俾錢。
        </p>
      </div>
      <div className="w-full rounded-xl bg-muted p-3.5 text-left text-sm">
        <p className="font-bold">{state.eventTitle}</p>
        <p className="text-xs text-muted-foreground">
          {formatSession(state.sessionDate)} · {state.section}
        </p>
        <p className="mt-2 font-semibold text-success">
          出價：{formatPrice(state.offeredPrice)} / 張 × {state.quantity} 張 ＝ 共 {formatPrice(state.total)}
        </p>
      </div>
      <a
        href={whatsappLink(OWNER_WHATSAPP, message)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-success text-base font-semibold text-success-foreground hover:opacity-90"
      >
        <MessageCircle className="size-5" aria-hidden />
        WhatsApp 通知店主睇出價
      </a>
      <button type="button" onClick={onClose} className="text-sm font-medium text-muted-foreground underline underline-offset-4">
        返回門票列表
      </button>
    </div>
  )
}
