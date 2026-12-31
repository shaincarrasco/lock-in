import { useEffect, useRef } from 'react'
import { countdown } from '../../../lib/dates.ts'
import { setState, useStore } from '../../../lib/store.ts'
import { cn } from '../../../ui/cn.ts'
import { useNow } from '../../../ui/hooks.ts'
import { beep } from '../beep.ts'

/** Counts down between sets. Hidden when rest is turned off. */
export function Rest({ total, hint }: { total: number; hint: string }) {
  const until = useStore((s) => s.restUntil)
  const now = useNow(250, until !== null)
  const left = until ? until - now : 0
  const rang = useRef<number | null>(null)
  useEffect(() => {
    if (!until || left > 0) return
    // Only ring if the rest just ended, not when someone comes back much later.
    if (rang.current !== until && left > -3000) beep()
    rang.current = until
    setState(() => ({ restUntil: null }))
  }, [until, left])
  const off = useStore((s) => s.train.rest === 'off')
  const on = until !== null && left > 0
  if (off && !on) return null
  return (
    <div
      className={cn('mx-5 mb-2 flex h-11 shrink-0 items-center gap-1 overflow-hidden rounded-control', on ? 'bg-sunken' : 'tight:hidden')}
      role="timer"
      aria-label="Rest"
    >
      {on ? (
        <>
          <div className="relative flex h-full flex-1 items-center px-3.5">
            <span
              aria-hidden
              className="absolute inset-0 origin-left bg-rope-soft transition-transform duration-300 ease-linear"
              style={{ transform: `scaleX(${Math.min(1, left / (total * 1000))})` }}
            />
            <span className="relative text-sub font-semibold">
              Rest <span className="ml-1 text-body font-bold">{countdown(left)}</span>
            </span>
          </div>
          <button
            type="button"
            className="tap h-11 px-3 text-sub font-semibold"
            onClick={() => setState((s) => ({ restUntil: (s.restUntil ?? Date.now()) + 30_000 }))}
          >
            +30 s
          </button>
          <button
            type="button"
            className="tap h-11 px-3.5 text-sub font-semibold text-rope-ink"
            onClick={() => setState(() => ({ restUntil: null }))}
          >
            Skip
          </button>
        </>
      ) : (
        <span className="w-full text-center text-sub text-ink-2">{hint}</span>
      )}
    </div>
  )
}
