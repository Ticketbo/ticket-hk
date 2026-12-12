'use client'

import { useEffect, useState } from 'react'
import { Map as MapIcon, X, ZoomIn } from 'lucide-react'

export function SeatMap({ src, title }: { src: string | null; title: string }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <section aria-labelledby="seat-map-heading" className="flex flex-col gap-3 rounded-2xl bg-card p-4">
      <h2 id="seat-map-heading" className="flex items-center gap-2 text-base font-bold">
        <MapIcon className="size-4" aria-hidden />
        查看座位表
      </h2>
      {src ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative overflow-hidden rounded-xl border border-border bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <img src={src} alt={`${title} 場館座位表`} className="max-h-72 w-full object-contain lg:max-h-none" />
          <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
            <ZoomIn className="size-3.5" aria-hidden />
            撳此放大
          </span>
        </button>
      ) : (
        <p className="rounded-xl bg-muted p-6 text-center text-sm text-muted-foreground">店主暫未上載座位表</p>
      )}

      {open && src && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="座位表放大檢視"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex flex-col bg-foreground/90"
        >
          <div className="flex justify-end p-3">
            <button
              type="button"
              onClick={() => setOpen(false)}
              autoFocus
              aria-label="關閉"
              className="flex size-11 items-center justify-center rounded-full bg-background text-foreground"
            >
              <X className="size-5" />
            </button>
          </div>
          <div className="flex-1 overflow-auto p-3" onClick={(e) => e.stopPropagation()}>
            <img src={src} alt={`${title} 場館座位表`} className="mx-auto w-[200%] max-w-none md:w-auto md:max-w-full" />
          </div>
          <p className="p-3 text-center text-xs text-background/70">左右上下拖動睇清楚各區域</p>
        </div>
      )}
    </section>
  )
}
