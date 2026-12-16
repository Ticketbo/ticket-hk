'use client'

import { useActionState, useState } from 'react'
import { CheckCircle2, Copy, Loader2, MessageCircle, Package, Sparkles, TrainFront, Upload } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { completeOfferOrder } from '@/app/actions/offer'
import type { OrderState } from '@/app/actions/order'
import {
  DELIVERY_LABEL,
  OWNER_FPS,
  OWNER_WHATSAPP,
  TICKET_TYPE_LABEL,
  formatPrice,
  formatSession,
  shortOrderId,
  whatsappLink,
  type DeliveryMethod,
  type Offer,
} from '@/lib/shop'
import { cn } from '@/lib/utils'

type PayGroup = 'transfer' | 'cash'

export function OfferCheckoutForm({
  offer,
  venue,
  posterUrl,
}: {
  offer: Offer
  venue: string
  posterUrl: string | null
}) {
  const [state, formAction, pending] = useActionState<OrderState, FormData>(completeOfferOrder, { ok: false })
  const [delivery, setDelivery] = useState<DeliveryMethod>('meetup')
  const [payGroup, setPayGroup] = useState<PayGroup>('transfer')
  const [transferType, setTransferType] = useState<'fps' | 'payme'>('fps')
  const [fileName, setFileName] = useState('')
  const [copied, setCopied] = useState(false)

  if (state.ok) {
    return (
      <div className="rounded-2xl bg-card p-4">
        <OfferOrderSuccess state={state} />
      </div>
    )
  }

  const unitPrice = Number(offer.accepted_price ?? offer.offered_price)
  const origPrice = Number(offer.original_price)
  const isCounter = offer.accepted_price !== null && Number(offer.accepted_price) !== Number(offer.offered_price)
  const total = Math.round(unitPrice * offer.quantity * 100) / 100
  const paymentMethod = payGroup === 'cash' ? 'cash' : transferType

  return (
    <>
      {/* Status Banner */}
      <div className="flex flex-col gap-1 rounded-2xl border border-success/30 bg-success/10 p-4">
        <p className="flex items-center gap-1.5 text-base font-bold text-success">
          <Sparkles className="size-4 shrink-0" aria-hidden />
          {isCounter ? '店主已回覆你嘅專屬優惠價！' : '店主已接受你嘅出價！'}
        </p>
        <p className="text-xs leading-relaxed text-foreground/80">
          {isCounter
            ? `你原先出價 ${formatPrice(offer.offered_price)}/張，店主為你提供專屬價 ${formatPrice(unitPrice)}/張。啱價請直接喺下面選擇交收方式同完成付款！`
            : '以下係為你鎖定嘅議定價錢，請選擇交收方式同完成付款確認訂單。'}
        </p>
        {offer.admin_note && (
          <p className="mt-1 rounded-lg bg-background/80 px-3 py-2 text-xs font-medium text-foreground">
            店主留言：{offer.admin_note}
          </p>
        )}
      </div>

      {/* Locked Offer Summary */}
      <section aria-label="議價訂單摘要" className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-sm shadow-indigo-950/5">
        <div className="flex gap-3">
          <div className="aspect-[3/4] w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
            {posterUrl && <img src={posterUrl} alt="" className="size-full object-cover" />}
          </div>
          <div className="min-w-0">
            <span className="inline-block rounded-md bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">
              專屬議定價
            </span>
            <p className="mt-0.5 line-clamp-2 font-bold">{offer.event_title}</p>
            {venue && <p className="text-sm text-muted-foreground">{venue}</p>}
          </div>
        </div>

        <dl className="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1.5 border-t border-border pt-3 text-sm">
          {offer.session_date && (
            <>
              <dt className="text-muted-foreground">場次</dt>
              <dd className="font-medium">{formatSession(offer.session_date)}</dd>
            </>
          )}
          <dt className="text-muted-foreground">區域</dt>
          <dd className="font-medium">{offer.section}</dd>
          {offer.seat_note && (
            <>
              <dt className="text-muted-foreground">座位詳情</dt>
              <dd className="whitespace-pre-line font-medium">{offer.seat_note}</dd>
            </>
          )}
          <dt className="text-muted-foreground">類型</dt>
          <dd className="font-medium">{TICKET_TYPE_LABEL[offer.ticket_type]}</dd>
          <dt className="text-muted-foreground">議定價</dt>
          <dd className="font-medium">
            <span className="font-bold text-success">{formatPrice(unitPrice)}</span> / 張
            {origPrice > unitPrice && (
              <span className="ml-2 text-xs text-muted-foreground line-through">原價 {formatPrice(origPrice)}</span>
            )}
          </dd>
          <dt className="text-muted-foreground">張數</dt>
          <dd className="font-medium">{offer.quantity} 張（已鎖定）</dd>
        </dl>

        <div className="flex items-baseline justify-between border-t border-border pt-3">
          <span className="text-sm font-semibold">專屬總金額</span>
          <span className="text-xl font-bold text-success">{formatPrice(total)}</span>
        </div>
      </section>

      {/* Checkout Form */}
      <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-sm shadow-indigo-950/5">
        <form action={formAction} className="flex flex-col gap-6">
          <input type="hidden" name="token" value={offer.token} />
          <input type="hidden" name="deliveryMethod" value={delivery} />
          <input type="hidden" name="paymentMethod" value={paymentMethod} />

          <fieldset className="flex flex-col gap-4">
            <legend className="mb-3 text-base font-semibold">聯絡資料</legend>
            <div className="flex flex-col gap-2">
              <Label htmlFor="customerName">姓名</Label>
              <Input
                id="customerName"
                name="customerName"
                required
                maxLength={50}
                defaultValue={offer.customer_name}
                autoComplete="name"
                className="h-11"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="customerPhone">WhatsApp 聯絡電話</Label>
              <Input
                id="customerPhone"
                name="customerPhone"
                type="tel"
                inputMode="tel"
                required
                defaultValue={offer.customer_phone}
                autoComplete="tel"
                className="h-11"
              />
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 text-base font-semibold">交收方式</legend>
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="交收方式">
              <ChoiceCard checked={delivery === 'meetup'} onSelect={() => setDelivery('meetup')} icon={<TrainFront className="size-5" />} label="地鐵面交" />
              <ChoiceCard checked={delivery === 'sf'} onSelect={() => setDelivery('sf')} icon={<Package className="size-5" />} label="順豐到付" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="details">{delivery === 'meetup' ? '首選地鐵站同方便時間' : '順豐站 / 智能櫃地址'}</Label>
              <Textarea
                key={delivery}
                id="details"
                name="details"
                required
                minLength={2}
                maxLength={300}
                rows={3}
                placeholder={delivery === 'meetup' ? '例如：旺角站 E2 出口，平日晚上 7 點後' : '例如：順豐站 852XXX（觀塘開源道）'}
              />
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 text-base font-semibold">付款方式</legend>
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="付款方式">
              <ChoiceCard checked={payGroup === 'transfer'} onSelect={() => setPayGroup('transfer')} label="FPS 轉數快 / PayMe" />
              <ChoiceCard checked={payGroup === 'cash'} onSelect={() => setPayGroup('cash')} label="面交現金 / 現場過數" />
            </div>

            {payGroup === 'transfer' ? (
              <div className="flex flex-col gap-4 rounded-2xl bg-muted p-4">
                <div className="flex gap-2" role="radiogroup" aria-label="轉帳方式">
                  {(['fps', 'payme'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      role="radio"
                      aria-checked={transferType === t}
                      onClick={() => setTransferType(t)}
                      className={cn(
                        'rounded-full border px-4 py-1.5 text-sm font-medium',
                        transferType === t ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background',
                      )}
                    >
                      {t === 'fps' ? 'FPS 轉數快' : 'PayMe'}
                    </button>
                  ))}
                </div>
                <div className="flex flex-col gap-1">
                  <p className="text-sm text-muted-foreground">請按議定總額轉帳 {formatPrice(total)} 到：</p>
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-background p-3">
                    <div>
                      <p className="text-xs text-muted-foreground">{transferType === 'fps' ? 'FPS 轉數快（電話號碼）' : 'PayMe（電話號碼）'}</p>
                      <p className="font-mono text-lg font-bold tracking-wider">{OWNER_FPS}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(OWNER_FPS)
                        setCopied(true)
                        setTimeout(() => setCopied(false), 1500)
                      }}
                      className="flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
                    >
                      <Copy className="size-3.5" aria-hidden />
                      {copied ? '已複製' : '複製'}
                    </button>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">上傳入數紙截圖</span>
                  <label
                    htmlFor="receipt"
                    className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-border bg-background px-4 py-6 text-center has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                  >
                    <Upload className="size-6 text-muted-foreground" aria-hidden />
                    <span className="text-sm font-medium">{fileName || '撳此揀選圖片'}</span>
                    <span className="text-xs text-muted-foreground">JPG / PNG / WEBP，最大 5MB</span>
                    <input
                      id="receipt"
                      name="receipt"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      required
                      className="sr-only"
                      onChange={(e) => setFileName(e.target.files?.[0]?.name ?? '')}
                    />
                  </label>
                </div>
              </div>
            ) : (
              <p className="rounded-2xl bg-muted p-4 text-sm leading-relaxed text-muted-foreground">
                交收時以現金或即場轉數付款，唔需要上傳入數紙。
              </p>
            )}
          </fieldset>

          {state.error && (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-success text-base font-bold text-success-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {pending ? '提交中…' : `確認落單並付款 · ${formatPrice(total)}`}
          </button>
        </form>
      </div>
    </>
  )
}

function ChoiceCard({
  checked,
  onSelect,
  label,
  icon,
}: {
  checked: boolean
  onSelect: () => void
  label: string
  icon?: React.ReactNode
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cn(
        'flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 px-3 py-3 text-sm font-medium text-balance transition-colors',
        checked ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted',
      )}
    >
      {icon}
      {label}
    </button>
  )
}

function OfferOrderSuccess({ state }: { state: Extract<OrderState, { ok: true }> }) {
  const code = shortOrderId(state.orderId)
  const message = [
    `你好！我已經透過議價專屬連結完成落單：`,
    `訂單編號：${code}`,
    `演出：${state.eventTitle}`,
    state.sessionDate ? `日期：${formatSession(state.sessionDate)}` : '',
    `區域：${state.section}（${state.quantity} 張）`,
    `議定總金額：${formatPrice(state.total)}`,
    `交收方式：${DELIVERY_LABEL[state.deliveryMethod]}（${state.details}）`,
  ]
    .filter(Boolean)
    .join('\n')

  return (
    <div className="flex flex-col items-center gap-5 py-8 text-center">
      <CheckCircle2 className="size-14 text-success" aria-hidden />
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-bold">落單成功！</h2>
        <p className="text-sm text-muted-foreground">店主確認收款後會盡快 WhatsApp 同你安排交收。</p>
      </div>
      <div className="w-full rounded-2xl bg-muted p-4">
        <p className="text-xs text-muted-foreground">訂單編號</p>
        <p className="font-mono text-2xl font-bold tracking-widest">{code}</p>
        <p className="mt-2 text-sm font-medium">{state.eventTitle}</p>
        <p className="text-sm text-muted-foreground">
          {[state.sessionDate && formatSession(state.sessionDate), state.section, `${state.quantity} 張`, formatPrice(state.total)]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <a
        href={whatsappLink(OWNER_WHATSAPP, message)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-success text-base font-semibold text-success-foreground hover:opacity-90"
      >
        <MessageCircle className="size-5" aria-hidden />
        WhatsApp 通知店主
      </a>
      <a href="/" className="text-sm font-medium underline underline-offset-4">
        返回首頁
      </a>
    </div>
  )
}
