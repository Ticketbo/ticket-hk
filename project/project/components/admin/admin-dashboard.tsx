'use client'

import Link from 'next/link'
import { LogOut, Store } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EventManager } from './event-manager'
import { TicketManager } from './ticket-manager'
import { OrderManager } from './order-manager'
import { logout } from '@/app/admin/actions'
import type { Order, ShowEvent, Ticket } from '@/lib/shop'

export type AdminOrder = Order & { receiptUrl: string | null }

export function AdminDashboard({ events, tickets, orders }: { events: ShowEvent[]; tickets: Ticket[]; orders: AdminOrder[] }) {
  const pending = orders.filter((o) => o.status === 'pending').length
  const ticketCounts: Record<string, number> = {}
  for (const t of tickets) ticketCounts[t.event_id] = (ticketCounts[t.event_id] ?? 0) + 1

  return (
    <div className="min-h-dvh bg-muted">
      <header className="sticky top-0 z-20 bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <h1 className="text-base font-bold">店主管理後台</h1>
          <div className="flex items-center gap-1">
            <Link href="/" className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm hover:bg-primary-foreground/10">
              <Store className="size-4" aria-hidden />
              網站
            </Link>
            <form action={logout}>
              <button type="submit" className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm hover:bg-primary-foreground/10">
                <LogOut className="size-4" aria-hidden />
                登出
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-4">
        <Tabs defaultValue="events" className="gap-4">
          <TabsList className="h-11! w-full bg-card">
            <TabsTrigger value="events" className="text-sm">
              演出（{events.length}）
            </TabsTrigger>
            <TabsTrigger value="tickets" className="text-sm">
              門票（{tickets.length}）
            </TabsTrigger>
            <TabsTrigger value="orders" className="text-sm">
              訂單{pending > 0 ? `（${pending}）` : ''}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="events">
            <EventManager events={events} ticketCounts={ticketCounts} />
          </TabsContent>
          <TabsContent value="tickets">
            <TicketManager events={events} tickets={tickets} />
          </TabsContent>
          <TabsContent value="orders">
            <OrderManager orders={orders} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}
