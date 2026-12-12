import Link from 'next/link'
import { Search, Ticket } from 'lucide-react'
import { CATEGORY_LABEL, SHOP_NAME, type EventCategory } from '@/lib/shop'
import { cn } from '@/lib/utils'

const FILTERS: { value: EventCategory | 'all'; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'concert', label: CATEGORY_LABEL.concert },
  { value: 'festival', label: CATEGORY_LABEL.festival },
  { value: 'sports', label: CATEGORY_LABEL.sports },
]

export function ShopHeader({ q, category }: { q: string; category: EventCategory | 'all' }) {
  return (
    <header className="bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pt-4 pb-5">
        <Link href="/" className="flex items-center gap-2 self-start text-lg font-bold tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-lg bg-success text-success-foreground">
            <Ticket className="size-4" aria-hidden />
          </span>
          {SHOP_NAME}
        </Link>

        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-balance md:text-3xl">搵飛、揀位、即買</h1>
          <p className="text-sm text-primary-foreground/70">演唱會、音樂節、體育賽事門票，店主親自核實</p>
        </div>

        <form action="/" method="get" role="search" className="relative">
          {category !== 'all' && <input type="hidden" name="category" value={category} />}
          <label htmlFor="shop-search" className="sr-only">
            搜尋歌手、演出或場地
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            id="shop-search"
            type="search"
            name="q"
            defaultValue={q}
            placeholder="搜尋歌手、演出名或場地…"
            className="h-12 w-full rounded-xl border-0 bg-background pr-24 pl-11 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-success/60"
          />
          <button
            type="submit"
            className="absolute top-1.5 right-1.5 h-9 rounded-lg bg-success px-4 text-sm font-semibold text-success-foreground hover:opacity-90"
          >
            搜尋
          </button>
        </form>
      </div>

      <nav aria-label="分類篩選" className="border-t border-primary-foreground/10">
        <ul className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-3">
          {FILTERS.map((f) => {
            const params = new URLSearchParams()
            if (q) params.set('q', q)
            if (f.value !== 'all') params.set('category', f.value)
            const href = params.size ? `/?${params}` : '/'
            const active = category === f.value
            return (
              <li key={f.value} className="shrink-0">
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-9 items-center rounded-full px-4 text-sm font-semibold transition-colors',
                    active
                      ? 'bg-background text-foreground'
                      : 'bg-primary-foreground/10 text-primary-foreground hover:bg-primary-foreground/20',
                  )}
                >
                  {f.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </header>
  )
}
