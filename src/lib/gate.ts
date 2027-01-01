import { addDays, fromDay, toDay } from './dates.ts'
import type { DayLog, State } from './schema.ts'
import { planFor } from './training.ts'

/** The iPhone app blocks by itself and says here whether it is on. null is the website, where the link decides. */
let app: boolean | null = null
export const setBlocking = (on: boolean | null): void => void (app = on)
export const blocking = (s: State): boolean => app ?? !!s.gate

/**
 * The times when Instagram and TikTok wait, as [from, to] in milliseconds. This is all the server ever gets: no
 * exercises, no plan, no reasons. A rest day, an optional workout, a day off and a finished workout all mean no wait.
 * It only reaches a week ahead, so a phone that stops opening Lock is not blocked for good.
 */
export function waits(s: State, now: number, on = blocking(s)): [number, number][] {
  if (!on || s.parts.off.includes('workout')) return []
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
    // Minutes earned with push-ups move the start, so it locks again without anyone telling the server.
    const start = Math.max(from.getTime(), s.days[day]?.pushups?.until ?? 0)
    if (start < to.getTime()) out.push([start, to.getTime()])
  }
  return out
}

export const MINUTE = 60_000
/** One push-up is one minute. Minutes run on the clock from now, or are added to what is still left. */
export const earn = (log: DayLog, reps: number, now: number): DayLog => ({
  ...log,
  pushups: { count: (log.pushups?.count ?? 0) + reps, until: Math.max(now, log.pushups?.until ?? 0) + reps * MINUTE },
})
/** When the earned minutes end, or null when none are left. */
export function openUntil(s: State, now: number): number | null {
  const until = s.days[toDay(new Date(now))]?.pushups?.until ?? 0
  return until > now ? until : null
}
