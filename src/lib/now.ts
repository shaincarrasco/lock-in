import { toMin, type Day } from './dates.ts'
import { missing, type NagId } from './nags.ts'
import type { State } from './schema.ts'
import { planFor } from './training.ts'

export type Step = NagId

/**
 * What to put in front of someone, most important first. A workout leads from two hours before it starts.
 * Earlier in the day, last night's sleep and this morning's weight are quicker, so they go first.
 */
export function queue(s: State, day: Day, min: number): Step[] {
  const others = missing(s, day, min)
    .map((m) => m.id)
    .filter((id) => id !== 'workout')
  if (s.active) return ['workout', ...others]
  const plan = planFor(day, s)
  if (!plan.focus || plan.done || s.days[day]?.off || s.parts.off.includes('workout')) return others
  if (min >= toMin(plan.event?.start ?? '17:00') - 120) return ['workout', ...others]
  const morning = (id: Step) => id === 'sleep' || id === 'weight'
  return [...others.filter(morning), 'workout', ...others.filter((id) => !morning(id))]
}
