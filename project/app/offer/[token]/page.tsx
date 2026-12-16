import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowLeft, MessageCircle } from 'lucide-react'
import { OfferCheckoutForm } from '@/components/offer/offer-checkout-form'
import { getServiceClient } from '@/lib/supabase/service'
import {
  OFFER_TOKEN_RE,
  OWNER_WHATSAPP,
  SHOP_NAME,
  shortOrderId,
  whatsappLink,
  type Offer,
} from '@/lib/shop'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: `專屬議價付款 | ${SHOP_NAME}`,
  robots: { index: false, follow: false },
}

export default async function OfferPayPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  let offer: Offer | null = null
  let venue = ''
  let posterUrl: string | null = null
  let stockIssue = ''

  if (OFFER_TOKEN_RE.test(token)) {
    const supabase = getServiceClient()
    const { data } = await supabase.from('offers').select('*').eq('token', token).maybeSingle()
    if (data) {
      offer = data as Offer

      if (offer.event_id) {
        const { data: ev } = await supabase
          .from('events')
          .select('venue, poster_url')
          .eq('id', offer.event_id)
          .maybeSingle()
        if (ev) {
          venue = ev.venue ?? ''
          posterUrl = ev.poster_url ?? null
        }
      }

      if (offer.status === 'accepted' && offer.ticket_id) {
        const { data: tk } = await supabase
          .from('tickets')
          .select('quantity, status')
          .eq('id', offer.ticket_id)
          .maybeSingle()
        if (!tk || tk.status !== 'available') {
          stockIssue = '唔好意思，呢組門票啱啱已經售出或被預訂，請 WhatsApp 聯絡店主查詢最新飛源。'
        } else if (Number(tk.quantity) < offer.quantity) {
          stockIssue = `唔好意思，呢組門票目前只剩餘 ${tk.quantity} 張（少於你出價嘅 ${offer.quantity} 張），請 WhatsApp 聯絡店主安排。`
        }
      }
    }
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 flex items-center gap-2 bg-gradient-to-r from-[#16103B] via-[#2D207F] to-[#5B21B6] px-2 py-2.5 text-white shadow-md shadow-indigo-950/15">
        <Link
          href={offer?.event_id ? `/event/${offer.event_id}` : '/'}
          className="flex size-10 items-center justify-center rounded-full hover:bg-white/10"
          aria-label="返回"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="text-base font-bold">專屬議價付款</h1>
      </header>

      <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-5">
        {!offer ? (
          <Notice text="搵唔到呢條專屬付款連結，可能已經失效。" />
        ) : offer.status === 'pending' ? (
          <Notice text="店主仲審核緊你嘅出價，接受後會經 WhatsApp 通知你返嚟呢條連結付款！" />
        ) : offer.status === 'rejected' || offer.status === 'cancelled' ? (
          <Notice text="呢個出價已經取消或失效，歡迎返回網站重新選購門票。" />
        ) : offer.status === 'paid' ? (
          <Notice
            text={`呢個出價已經完成落單${offer.order_id ? `（訂單編號 #${shortOrderId(offer.order_id)}）` : ''}，唔需要重複付款！`}
          />
        ) : stockIssue ? (
          <Notice text={stockIssue} showWhatsApp />
        ) : (
          <OfferCheckoutForm offer={offer} venue={venue} posterUrl={posterUrl} />
        )}
      </main>
    </div>
  )
}

function Notice({ text, showWhatsApp = false }: { text: string; showWhatsApp?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl bg-card px-5 py-16 text-center">
      <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
      {showWhatsApp && (
        <a
          href={whatsappLink(OWNER_WHATSAPP, '你好！我撳入議價專屬付款連結時見到庫存有變動，想查詢一下。')}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-success px-5 text-sm font-semibold text-success-foreground hover:opacity-90"
        >
          <MessageCircle className="size-4" aria-hidden />
          WhatsApp 聯絡店主
        </a>
      )}
      <Link href="/" className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">
        返回首頁
      </Link>
    </div>
  )
}
