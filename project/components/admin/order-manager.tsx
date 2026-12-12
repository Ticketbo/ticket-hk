'use client'

import { useEffect, useState, useTransition } from 'react'
import { MessageCircle, Phone, X } from 'lucide-react'
import { updateOrderStatus } from '@/app/admin/actions'
import {
  DELIVERY_LABEL,
  ORDER_STATUSES,
  ORDER_STATUS_LABEL,
  PAYMENT_LABEL,
  formatPrice,
  formatSession,
  shortOrderId,
  whatsappLink,
  type OrderStatus,
} from '@/lib/shop'
import { cn } from '@/lib/utils'
import type { AdminOrder } from './admin-dashboard'

const STATUS_STYLE: Record<OrderStatus, string> = {
  pending: 'bg-warning text-warning-foreground',
  paid: 'bg-primary text-primary-foreground',
  completed: 'bg-success text-success-foreground',
}

export function OrderManager({ orders }: { orders: AdminOrder[] }) {
  const [viewing, setViewing] = useState<string | null>(null)

  if (orders.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">暫時未有訂單。</p>
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {orders.map((o) => (
          <OrderRow key={o.id} order={o} onViewReceipt={setViewing} />
        ))}
      </ul>
      {viewing && <ReceiptLightbox src={viewing} onClose={() => setViewing(null)} />}
    </>
  )
}

function OrderRow({ order, onViewReceipt }: { order: AdminOrder; onViewReceipt: (url: string) => void }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const created = new Date(order.created_at).toLocaleString('zh-HK', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const code = shortOrderId(order.id)
  const message = `你好 ${order.customer_name}，我係 hkticket 店主，想同你確認訂單 ${code}（${order.event_title}${order.section ? ` ${order.section}` : ''}）。`

  return (
    <li className={cn('flex flex-col gap-3 rounded-2xl border border-border bg-card p-4', isPending && 'opacity-70')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-xs text-muted-foreground">
            #{code} · {created}
          </p>
          <p className="line-clamp-2 font-semibold">{order.event_title}</p>
          {(order.section || order.session_date) && (
            <p className="text-sm text-muted-foreground">
              {[order.session_date && formatSession(order.session_date), order.section, order.quantity && `${order.quantity} 張`]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
          {order.total_amount !== null && <p className="text-sm font-bold">{formatPrice(order.total_amount)}</p>}
        </div>
        <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS_STYLE[order.status])}>
          {ORDER_STATUS_LABEL[order.status]}
        </span>
      </div>

      <dl className="grid grid-cols-[5rem_1fr] gap-x-3 gap-y-1.5 rounded-xl bg-muted p-3 text-sm">
        <dt className="text-muted-foreground">客人</dt>
        <dd className="font-medium">{order.customer_name}</dd>
        <dt className="text-muted-foreground">電話</dt>
        <dd>
          <a href={`tel:${order.customer_phone}`} className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline">
            <Phone className="size-3.5" aria-hidden />
            {order.customer_phone}
          </a>
        </dd>
        <dt className="text-muted-foreground">交收</dt>
        <dd>
          <span className="font-medium">{DELIVERY_LABEL[order.delivery_method]}</span>
          <span className="block whitespace-pre-line text-muted-foreground">{order.meetup_details}</span>
        </dd>
        <dt className="text-muted-foreground">付款</dt>
        <dd className="font-medium">{PAYMENT_LABEL[order.payment_method]}</dd>
      </dl>

      {order.receiptUrl ? (
        <button
          type="button"
          onClick={() => onViewReceipt(order.receiptUrl!)}
          className="flex items-center gap-3 rounded-xl border border-border p-2 text-left hover:bg-muted"
        >
          <img src={order.receiptUrl} alt="" className="size-14 rounded-lg object-cover" />
          <span className="text-sm font-medium">入數紙截圖（撳此放大）</span>
        </button>
      ) : order.payment_method !== 'cash' ? (
        <p className="text-xs text-muted-foreground">冇入數紙</p>
      ) : null}

      <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1" role="radiogroup" aria-label="訂單狀態">
        {ORDER_STATUSES.map((s) => {
          const active = order.status === s
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={active || isPending}
              onClick={() =>
                startTransition(async () => {
                  const res = await updateOrderStatus(order.id, s)
                  setError(res.ok ? '' : res.error ?? '操作失敗')
                })
              }
              className={cn(
                'h-9 rounded-lg text-sm font-medium transition-colors',
                active ? STATUS_STYLE[s] : 'text-muted-foreground hover:bg-background',
              )}
            >
              {ORDER_STATUS_LABEL[s]}
            </button>
          )
        })}
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}

      <a
        href={whatsappLink(order.customer_phone, message)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-11 items-center justify-center gap-2 rounded-xl bg-success font-semibold text-success-foreground hover:opacity-90"
      >
        <MessageCircle className="size-4" aria-hidden />
        WhatsApp 聯絡客人
      </a>
    </li>
  )
}

function ReceiptLightbox({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="入數紙截圖"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/80 p-4"
    >
      <button
        type="button"
        onClick={onClose}
        autoFocus
        aria-label="關閉"
        className="absolute top-4 right-4 flex size-10 items-center justify-center rounded-full bg-background text-foreground"
      >
        <X className="size-5" />
      </button>
      <img src={src} alt="入數紙截圖" className="max-h-full max-w-full rounded-xl object-contain" onClick={(e) => e.stopPropagation()} />
    </div>
  )
}
