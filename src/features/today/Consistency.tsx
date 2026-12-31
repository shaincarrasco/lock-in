/*
 * Activity grid based on the GitHub Calendar from componentry.dev (MIT, © 2026 Harsh Jadhav).
 * Reads your own log instead of GitHub, and answers to taps instead of hover.
 */
import { useState } from 'react'
import { addDays, relativeDay, weekOf, type Day } from '../../lib/dates.ts'
import type { State } from '../../lib/schema.ts'
import { cn } from '../../ui/cn.ts'

const WEEKS = 14
const LEVEL = ['bg-sunken', 'bg-rope/30', 'bg-rope/55', 'bg-rope/80', 'bg-rope']

export function activity(s: Pick<State, 'sessions' | 'foods' | 'studied' | 'days'>): Map<Day, Set<string>> {
  const m = new Map<Day, Set<string>>()
  const add = (d: Day, what: string) => (m.get(d) ?? m.set(d, new Set()).get(d)!).add(what)
  for (const x of s.sessions) add(x.date, 'Workout')
  for (const x of s.foods) add(x.date, 'Food')
  for (const x of s.studied) add(x.date, 'Study')
  for (const [d, x] of Object.entries(s.days)) {
    if (x.sleep !== undefined) add(d, 'Sleep')
    if (x.habits?.length) add(d, 'Habits')
  }
  return m
}

export function Consistency({ today, data }: { today: Day; data: Map<Day, Set<string>> }) {
  const [picked, setPicked] = useState(today)
  const first = addDays(weekOf(today)[0]!, -(WEEKS - 1) * 7)
  const what = [...(data.get(picked) ?? [])]
  return (
    <div className="rounded-card bg-surface p-5">
      <div className="grid grid-flow-col grid-rows-7 gap-1">
        {Array.from({ length: WEEKS * 7 }, (_, i) => addDays(first, i)).map((d) => (
          <button
            key={d}
            type="button"
            tabIndex={d === picked ? 0 : -1}
            disabled={d > today}
            aria-pressed={d === picked}
            aria-label={`${relativeDay(d, today)}: ${[...(data.get(d) ?? [])].join(', ') || 'nothing logged'}`}
            onClick={() => setPicked(d)}
            onKeyDown={(e) => {
              const n = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key]
              if (!n) return
              e.preventDefault()
              const next = addDays(d, n)
              if (next >= first && next <= today) {
                setPicked(next)
                const all = [...e.currentTarget.parentElement!.children] as HTMLElement[]
                all[all.indexOf(e.currentTarget) + n]?.focus()
              }
            }}
            className={cn(
              'aspect-square w-full rounded-[4px]',
              d > today ? 'opacity-0' : LEVEL[Math.min(4, data.get(d)?.size ?? 0)],
              d === picked && 'outline-2 outline-offset-1 outline-ink',
            )}
          />
        ))}
      </div>
      <p aria-live="polite" className="mt-3.5 text-sub text-ink-2">
        <b className="font-semibold text-ink">{relativeDay(picked, today)}</b>:{' '}
        {what.length ? what.join(', ').toLowerCase() : 'nothing logged'}
      </p>
    </div>
  )
}
