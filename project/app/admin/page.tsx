import type { Metadata } from 'next'
import { isAdmin } from '@/lib/admin-auth'
import { getServiceClient } from '@/lib/supabase/service'
import { AdminLogin } from '@/components/admin/admin-login'
import { AdminDashboard, type AdminOrder } from '@/components/admin/admin-dashboard'
import type { Offer, Order, ShowEvent, Ticket } from '@/lib/shop'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: '店主管理後台', robots: { index: false, follow: false } }

export default async function AdminPage() {
  if (!(await isAdmin())) return <AdminLogin />

  const supabase = getServiceClient()
  const [{ data: events }, { data: tickets }, { data: orders }, { data: offers }] = await Promise.all([
    supabase.from('events').select('*').order('created_at', { ascending: false }),
    supabase.from('tickets').select('*').order('session_date', { ascending: true }),
    supabase
      .from('orders')
      .select('*, products(title, price)')
      .order('created_at', { ascending: false })
      .limit(300),
    supabase.from('offers').select('*').order('created_at', { ascending: false }).limit(200),
  ])

  const rawOrders = (orders ?? []) as (Order & { products: { title: string; price: number } | null })[]
  const paths = rawOrders.map((o) => o.payment_proof_url).filter((p): p is string => !!p)
  const signed = new Map<string, string>()
  if (paths.length) {
    const { data } = await supabase.storage.from('receipts').createSignedUrls(paths, 60 * 60)
    data?.forEach((d) => d.path && d.signedUrl && signed.set(d.path, d.signedUrl))
  }

  const adminOrders: AdminOrder[] = rawOrders.map(({ products, ...o }) => ({
    ...o,
    // Orders placed before the ticket upgrade only reference the legacy products table.
    event_title: o.event_title ?? products?.title ?? '（演出已刪除）',
    total_amount: o.total_amount ?? products?.price ?? null,
    receiptUrl: o.payment_proof_url ? signed.get(o.payment_proof_url) ?? null : null,
  }))

  return (
    <AdminDashboard
      events={(events ?? []) as ShowEvent[]}
      tickets={(tickets ?? []) as Ticket[]}
      orders={adminOrders}
      offers={(offers ?? []) as Offer[]}
    />
  )
}
