import { useLayoutEffect, useMemo, useRef } from 'react'
import { addDays, longDate, shortWeekday, weekOf, type Day } from '../../lib/dates.ts'
import { useStore } from '../../lib/store.ts'
import { cn } from '../../ui/cn.ts'
import { activity } from './Consistency.tsx'

const WEEKS = 26

/** History: this week, and a swipe for each week before it. */
export function WeekStrip({ day, today, onPick }: { day: Day; today: Day; onPick: (d: Day) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const { sessions, foods, studied, days } = useStore((s) => s)
  const data = useMemo(() => activity({ sessions, foods, studied, days }), [sessions, foods, studied, days])
  const weeks = useMemo(() => {
    const logged = [...data.keys()].sort()[0] ?? today
    const first = addDays(weekOf(today)[0]!, -(WEEKS - 1) * 7)
    return Array.from({ length: WEEKS }, (_, i) => weekOf(addDays(first, i * 7))).filter((w) => w[6]! >= logged)
  }, [data, today])
  const at = weeks.findIndex((w) => w.includes(day))
  useLayoutEffect(() => {
    const el = box.current
    if (el) el.scrollLeft = at * el.clientWidth
  }, [at])

  return (
    <div
      ref={box}
      role="group"
      aria-label="Days. Swipe for earlier weeks"
      className="no-bar -mx-5 mb-5 flex short:mb-3 snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
    >
      {weeks.map((w) => (
        <div key={w[0]} className="grid w-full shrink-0 snap-center grid-cols-7 px-3">
          {w.map((d) => {
            const what = data.get(d)
            return (
              <button
                key={d}
                type="button"
                disabled={d > today}
                aria-pressed={d === day}
                tabIndex={w.includes(day) ? 0 : -1}
                onClick={() => onPick(d)}
                className={cn(
                  'relative flex h-16 flex-col items-center justify-center gap-0.5 rounded-control transition-colors',
                  d === day && 'bg-surface',
                )}
              >
                <span className="sr-only">{`${d === today ? 'Today, ' : ''}${longDate(d)}: ${[...(what ?? [])].join(', ').toLowerCase() || 'nothing logged'}`}</span>
                <span aria-hidden className={cn('text-cap font-medium', d === day ? 'text-ink' : 'text-ink-2')}>
                  {shortWeekday(d).slice(0, 1)}
                </span>
                <span aria-hidden className={cn('text-body font-bold', d === day ? 'text-ink' : 'text-ink-2')}>
                  {Number(d.slice(8))}
                </span>
                {d === today ? (
                  <span aria-hidden className="tape h-1 w-5" />
                ) : (
                  <span
                    aria-hidden
                    className={cn('h-1 rounded-full', what?.has('Workout') ? 'w-5 bg-rope' : what ? 'w-1 bg-ink-3' : 'w-1 bg-transparent')}
                  />
                )}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
