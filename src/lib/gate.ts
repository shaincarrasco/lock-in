import { addDays, fromDay, toDay } from './dates.ts'
import type { State } from './schema.ts'
import { planFor } from './training.ts'

/**
 * The times when Instagram and TikTok wait, as [from, to] in milliseconds. This is all the server ever gets: no
 * exercises, no plan, no reasons. A rest day, an optional workout, a day off and a finished workout all mean no wait.
 * It only reaches a week ahead, so a phone that stops opening Lock is not blocked for good.
 */
export function waits(s: State, now: number): [number, number][] {
  if (!s.gate || s.parts.off.includes('workout')) return []
  const out: [number, number][] = []
  const first = toDay(new Date(now))
  for (let i = 0; i < 7; i++) {
    const day = addDays(first, i)
    const plan = planFor(day, s)
    if (!plan.focus || plan.done || plan.event?.optional || s.days[day]?.off) continue
    const from = fromDay(day)
    from.setHours(4, 0, 0, 0)
    const to = fromDay(addDays(day, 1))
    to.setHours(0, 0, 0, 0)
    out.push([from.getTime(), to.getTime()])
  }
  return out
}
