import Link from 'next/link'
import { Search, Sparkles, Ticket } from 'lucide-react'
import { CATEGORY_LABEL, SHOP_NAME, type EventCategory } from '@/lib/shop'
import { cn } from '@/lib/utils'

const FILTERS: { value: EventCategory | 'all'; label: string }[] = [
  { value: 'all', label: '全部演出' },
  { value: 'concert', label: CATEGORY_LABEL.concert },
  { value: 'festival', label: CATEGORY_LABEL.festival },
  { value: 'sports', label: CATEGORY_LABEL.sports },
]

export function ShopHeader({ q, category }: { q: string; category: EventCategory | 'all' }) {
  return (
    <header className="relative overflow-hidden bg-gradient-to-br from-[#130D36] via-[#2D207F] to-[#6D28D9] text-white">
      {/* Soft Starlight Aurora Glow Orbs */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -left-20 size-72 rounded-full bg-fuchsia-500/25 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -bottom-24 size-80 rounded-full bg-indigo-400/25 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/3 left-1/2 size-64 -translate-x-1/2 rounded-full bg-violet-400/15 blur-3xl"
      />

      <div className="relative mx-auto flex max-w-6xl flex-col gap-5 px-4 pt-5 pb-6 md:pt-7 md:pb-8">
        {/* Top Brand Row */}
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="group flex items-center gap-2.5 self-start text-lg font-bold tracking-tight">
            <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-lg shadow-emerald-950/30 ring-1 ring-white/25 transition-transform group-hover:scale-105">
              <Ticket className="size-4.5" aria-hidden />
            </span>
            <span className="text-xl font-extrabold tracking-tight">{SHOP_NAME}</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur-md">
            <Sparkles className="size-3.5 text-emerald-300" aria-hidden />
            香港現貨門票・支援出價
          </span>
        </div>

        {/* Expressive Headline */}
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl leading-tight font-extrabold tracking-tight text-balance md:text-4xl">
            搵飛、揀位、
            <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-violet-200 bg-clip-text text-transparent">
              即時落單或出價
            </span>
          </h1>
          <p className="text-sm text-indigo-100/80 md:text-base">
            演唱會、音樂節、體育賽事精選好位，店主親自核實交收
          </p>
        </div>

        {/* Frosted Glassmorphism Search Bar */}
        <form
          action="/"
          method="get"
          role="search"
          className="relative rounded-2xl border border-white/25 bg-white/15 p-1.5 shadow-2xl shadow-indigo-950/35 backdrop-blur-xl transition-all focus-within:border-white/45 focus-within:bg-white/20"
        >
          {category !== 'all' && <input type="hidden" name="category" value={category} />}
          <label htmlFor="shop-search" className="sr-only">
            搜尋歌手、演出或場地
          </label>
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3.5 size-5 text-white/75"
              aria-hidden
            />
            <input
              id="shop-search"
              type="search"
              name="q"
              defaultValue={q}
              placeholder="搜尋歌手、演出名或場地（例如：紅館、啟德）…"
              className="h-11 w-full rounded-xl border-0 bg-transparent pr-24 pl-11 text-base text-white outline-none placeholder:text-indigo-100/70"
            />
            <button
              type="submit"
              className="absolute right-1 h-9 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 text-sm font-bold text-white shadow-md shadow-emerald-950/25 transition-all hover:brightness-110"
            >
              搜尋
            </button>
          </div>
        </form>

        {/* Glass Category Filter Pills */}
        <nav aria-label="分類篩選">
          <ul className="flex gap-2 overflow-x-auto pb-0.5">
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
                      'flex h-9 items-center rounded-full px-4 text-sm font-semibold transition-all',
                      active
                        ? 'bg-white text-[#231964] shadow-md shadow-indigo-950/25'
                        : 'border border-white/15 bg-white/10 text-white/90 backdrop-blur-md hover:bg-white/20',
                    )}
                  >
                    {f.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>
    </header>
  )
}
