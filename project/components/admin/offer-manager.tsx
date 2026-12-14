'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  Phone,
  XCircle,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { acceptOffer, cancelOffer, rejectOffer } from '@/app/admin/actions'
import {
  OFFER_STATUS_LABEL,
  TICKET_TYPE_LABEL,
  formatPrice,
  formatSession,
  shortOrderId,
  whatsappLink,
  type Offer,
  type OfferStatus,
} from '@/lib/shop'
import { cn } from '@/lib/utils'

const STATUS_STYLE: Record<OfferStatus, string> = {
  pending: 'bg-warning text-warning-foreground',
  accepted: 'bg-primary text-primary-foreground',
  paid: 'bg-success text-success-foreground',
  rejected: 'bg-muted text-muted-foreground',
  cancelled: 'bg-muted text-muted-foreground',
}

type Filter = 'all' | 'pending' | 'accepted' | 'paid' | 'closed'

export function OfferManager({ offers }: { offers: Offer[] }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [origin, setOrigin] = useState('')

  useEffect(() => {
    setOrigin(window.location.origin)
  }, [])

  const counts = useMemo(() => {
    let pending = 0
    let accepted = 0
    let paid = 0
    let closed = 0
    for (const o of offers) {
      if (o.status === 'pending') pending++
      else if (o.status === 'accepted') accepted++
      else if (o.status === 'paid') paid++
      else closed++
    }
    return { all: offers.length, pending, accepted, paid, closed }
  }, [offers])

  const visible = useMemo(() => {
    return offers.filter((o) => {
      if (filter === 'all') return true
      if (filter === 'closed') return o.status === 'rejected' || o.status === 'cancelled'
      return o.status === filter
    })
  }, [offers, filter])

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: `全部（${counts.all}）` },
    { id: 'pending', label: `待處理（${counts.pending}）` },
    { id: 'accepted', label: `待付款（${counts.accepted}）` },
    { id: 'paid', label: `已落單（${counts.paid}）` },
    { id: 'closed', label: `已拒絕/取消（${counts.closed}）` },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-3.5">
        <p className="text-xs leading-relaxed text-muted-foreground">
          客人喺前台撳「向店主出價」就會出現喺呢度。你可以直接按客人出價 <strong>Accept</strong>，或者修改金額做 <strong>還價</strong>；接受後會自動產生一條專屬付款連結，撳一粒掣即可經 WhatsApp 發俾客人直接用 FPS / PayMe / 面交完成付款！
        </p>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pt-1">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={cn(
                'h-8 shrink-0 rounded-full border px-3 text-xs font-semibold whitespace-nowrap transition-colors',
                filter === f.id
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:bg-muted',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card py-12 text-center text-sm text-muted-foreground">
          {offers.length === 0 ? '暫時未有客人出價。' : '呢個分類暫時冇出價紀錄。'}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((o) => (
            <OfferRow key={o.id} offer={o} origin={origin} />
          ))}
        </ul>
      )}
    </div>
  )
}

function OfferRow({ offer, origin }: { offer: Offer; origin: string }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [priceInput, setPriceInput] = useState(String(Number(offer.accepted_price ?? offer.offered_price)))
  const [noteInput, setNoteInput] = useState(offer.admin_note ?? '')
  const [copied, setCopied] = useState(false)
  const [editingAccepted, setEditingAccepted] = useState(false)

  useEffect(() => {
    setPriceInput(String(Number(offer.accepted_price ?? offer.offered_price)))
    setNoteInput(offer.admin_note ?? '')
  }, [offer.accepted_price, offer.offered_price, offer.admin_note])

  const created = new Date(offer.created_at).toLocaleString('zh-HK', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

  const origUnit = Number(offer.original_price)
  const offerUnit = Number(offer.offered_price)
  const acceptedUnit = offer.accepted_price !== null ? Number(offer.accepted_price) : null
  const inputUnit = Number(priceInput)
  const isCounterInput = Number.isFinite(inputUnit) && inputUnit !== offerUnit
  const diff = offerUnit - origUnit
  const diffPct = origUnit > 0 ? Math.round((diff / origUnit) * 100) : 0

  const payUrl = `${origin || ''}/offer/${offer.token}`

  const finalUnit = acceptedUnit ?? offerUnit
  const finalTotal = Math.round(finalUnit * offer.quantity * 100) / 100
  const isCounterAccepted = acceptedUnit !== null && acceptedUnit !== offerUnit

  const waPayMessage = isCounterAccepted
    ? [
        `你好 ${offer.customer_name}！多謝你對「${offer.event_title}」（${offer.session_date ? formatSession(offer.session_date) + ' · ' : ''}${offer.section} · ${offer.quantity} 張）出價。`,
        `呢組門票最低可以做到 ${formatPrice(finalUnit)}/張（共 ${formatPrice(finalTotal)}）。`,
        offer.admin_note ? `備註：${offer.admin_note}` : '',
        `如果你啱價，請直接撳以下專屬連結選擇交收方式同付款（FPS / PayMe / 面交）：`,
        payUrl,
      ]
        .filter(Boolean)
        .join('\n')
    : [
        `你好 ${offer.customer_name}！你出價 ${formatPrice(finalUnit)}/張（${offer.quantity} 張共 ${formatPrice(finalTotal)}）買「${offer.event_title}」（${offer.session_date ? formatSession(offer.session_date) + ' · ' : ''}${offer.section}），我已經接受咗！`,
        offer.admin_note ? `備註：${offer.admin_note}` : '',
        `請撳以下專屬付款連結選擇交收方式同完成付款（FPS / PayMe / 面交）：`,
        payUrl,
      ]
        .filter(Boolean)
        .join('\n')

  const handleAccept = () => {
    setError('')
    startTransition(async () => {
      const res = await acceptOffer(offer.id, priceInput, noteInput)
      if (!res.ok) {
        setError(res.error ?? '操作失敗')
      } else {
        setEditingAccepted(false)
      }
    })
  }

  const handleReject = () => {
    if (!confirm('確定拒絕呢個出價？')) return
    setError('')
    startTransition(async () => {
      const res = await rejectOffer(offer.id)
      if (!res.ok) setError(res.error ?? '操作失敗')
    })
  }

  const handleCancel = () => {
    if (!confirm('確定撤銷呢條專屬付款連結？撤銷後客人將無法再透過連結付款。')) return
    setError('')
    startTransition(async () => {
      const res = await cancelOffer(offer.id)
      if (!res.ok) setError(res.error ?? '操作失敗')
    })
  }

  return (
    <li className={cn('flex flex-col gap-3 rounded-2xl border border-border bg-card p-4', isPending && 'opacity-70')}>
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-xs text-muted-foreground">{created}</p>
          <p className="line-clamp-2 font-bold">{offer.event_title}</p>
          <p className="text-sm text-muted-foreground">
            {[
              offer.session_date && formatSession(offer.session_date),
              offer.section,
              TICKET_TYPE_LABEL[offer.ticket_type],
              `${offer.quantity} 張`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS_STYLE[offer.status])}>
          {OFFER_STATUS_LABEL[offer.status]}
        </span>
      </div>

      {/* Price Comparison Strip */}
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted p-3 text-center">
        <div>
          <p className="text-[11px] text-muted-foreground">原標價 / 張</p>
          <p className="text-sm font-semibold">{formatPrice(origUnit)}</p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">客人出價 / 張</p>
          <p className="text-sm font-bold text-primary">{formatPrice(offerUnit)}</p>
          {origUnit > 0 && diff !== 0 && (
            <p className={cn('text-[11px] font-medium', diff < 0 ? 'text-destructive' : 'text-success')}>
              {diff > 0 ? `+${diffPct}%` : `${diffPct}%`}
            </p>
          )}
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">
            {acceptedUnit !== null ? `議定總額 (${offer.quantity}張)` : `出價總額 (${offer.quantity}張)`}
          </p>
          <p className="text-sm font-bold text-success">{formatPrice(finalTotal)}</p>
          {isCounterAccepted && (
            <p className="text-[11px] font-medium text-primary">還價 {formatPrice(acceptedUnit)}/張</p>
          )}
        </div>
      </div>

      {/* Customer Info */}
      <dl className="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">客人</dt>
        <dd className="font-medium">{offer.customer_name}</dd>
        <dt className="text-muted-foreground">電話</dt>
        <dd>
          <a href={`tel:${offer.customer_phone}`} className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline">
            <Phone className="size-3.5" aria-hidden />
            {offer.customer_phone}
          </a>
        </dd>
        {offer.customer_note && (
          <>
            <dt className="text-muted-foreground">客人備註</dt>
            <dd className="whitespace-pre-line text-foreground">{offer.customer_note}</dd>
          </>
        )}
      </dl>

      {/* Pending Action Form (Accept OR Counter-Offer) */}
      {(offer.status === 'pending' || (offer.status === 'accepted' && editingAccepted)) && (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-3">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor={`acc-price-${offer.id}`} className="text-xs">
                接受 / 還價單價 (HK$)
              </Label>
              <Input
                id={`acc-price-${offer.id}`}
                type="number"
                inputMode="decimal"
                min={1}
                step="0.01"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className="h-10 bg-background font-semibold"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`acc-note-${offer.id}`} className="text-xs">
                俾客人留言（選填，會顯示喺付款頁）
              </Label>
              <Input
                id={`acc-note-${offer.id}`}
                maxLength={300}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="例如：呢個價可以，請 2 小時內入數"
                className="h-10 bg-background"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={handleAccept}
              className="flex h-10 flex-[2] items-center justify-center gap-1.5 rounded-xl bg-success px-3 text-sm font-bold text-success-foreground hover:opacity-90 disabled:opacity-60"
            >
              {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />}
              {editingAccepted
                ? '更新議定價'
                : isCounterInput && Number.isFinite(inputUnit) && inputUnit > 0
                  ? `以 ${formatPrice(inputUnit)} 還價並產生付款連結`
                  : '接受出價並產生付款連結'}
            </button>
            {editingAccepted ? (
              <button
                type="button"
                onClick={() => setEditingAccepted(false)}
                className="h-10 rounded-xl border border-border bg-background px-3 text-sm font-medium hover:bg-muted"
              >
                取消
              </button>
            ) : (
              <button
                type="button"
                disabled={isPending}
                onClick={handleReject}
                className="flex h-10 items-center justify-center gap-1 rounded-xl border border-destructive/30 px-3 text-sm font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-60"
              >
                <XCircle className="size-4" aria-hidden />
                拒絕
              </button>
            )}
          </div>
        </div>
      )}

      {/* Accepted State: Exclusive Payment Link + 1-Click WhatsApp Send */}
      {offer.status === 'accepted' && !editingAccepted && (
        <div className="flex flex-col gap-2.5 rounded-xl border border-success/30 bg-success/5 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-success">
              {isCounterAccepted
                ? `已發出還價：${formatPrice(finalUnit)} / 張（共 ${formatPrice(finalTotal)}）`
                : `已接受出價：${formatPrice(finalUnit)} / 張（共 ${formatPrice(finalTotal)}）`}
            </span>
            <a
              href={`/offer/${offer.token}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline"
            >
              預覽付款頁
              <ExternalLink className="size-3" aria-hidden />
            </a>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-2">
            <code className="min-w-0 flex-1 truncate font-mono text-xs">{payUrl}</code>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(payUrl)
                setCopied(true)
                setTimeout(() => setCopied(false), 1800)
              }}
              className="flex shrink-0 items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-semibold hover:bg-muted"
            >
              <Copy className="size-3" aria-hidden />
              {copied ? '已複製' : '複製連結'}
            </button>
          </div>

          <a
            href={whatsappLink(offer.customer_phone, waPayMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-success font-semibold text-success-foreground hover:opacity-90"
          >
            <MessageCircle className="size-4" aria-hidden />
            WhatsApp 發送專屬付款連結俾客人
          </a>

          <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
            <button
              type="button"
              onClick={() => setEditingAccepted(true)}
              className="font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              修改議定價 / 留言
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleCancel}
              className="inline-flex items-center gap-1 font-medium text-destructive hover:underline"
            >
              <Ban className="size-3" aria-hidden />
              撤銷付款連結
            </button>
          </div>
        </div>
      )}

      {/* Paid State */}
      {offer.status === 'paid' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-success/10 p-3 text-sm">
          <span className="flex items-center gap-1.5 font-semibold text-success">
            <CheckCircle2 className="size-4" aria-hidden />
            客人已完成落單{offer.order_id ? `（訂單 #${shortOrderId(offer.order_id)}）` : ''}
          </span>
          <a
            href={whatsappLink(
              offer.customer_phone,
              `你好 ${offer.customer_name}，我已收到你「${offer.event_title}」嘅議價訂單，而家同你安排交收！`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-success px-3 py-1.5 text-xs font-semibold text-success-foreground hover:opacity-90"
          >
            <MessageCircle className="size-3.5" aria-hidden />
            WhatsApp 客人
          </a>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </li>
  )
}
