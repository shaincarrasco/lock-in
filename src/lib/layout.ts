import { addDays, type Day } from './dates.ts'
import type { State } from './schema.ts'

/** The parts of Today, in the order they come unless someone moves them. */
export const PARTS = [
  { id: 'workout', name: 'Workout' },
  { id: 'sleep', name: 'Sleep' },
  { id: 'weight', name: 'Weight' },
  { id: 'water', name: 'Water' },
  { id: 'food', name: 'Food' },
  { id: 'stack', name: 'Supplements' },
  { id: 'habits', name: 'Habits' },
  { id: 'study', name: 'Study' },
  { id: 'tasks', name: 'To do' },
  { id: 'mood', name: 'Mood and energy' },
  { id: 'sore', name: 'Sore spots' },
  { id: 'notes', name: 'Anything else' },
  { id: 'history', name: 'Day and history' },
] as const
export type Part = (typeof PARTS)[number]['id']

/** Every part in this person's order. One added in a newer version goes where it normally sits. */
export function partOrder(parts: State['parts']): Part[] {
  const all = PARTS.map((p) => p.id)
  const mine = parts.order.filter((x): x is Part => (all as string[]).includes(x))
  for (const [i, id] of all.entries()) if (!mine.includes(id)) mine.splice(i, 0, id)
  return mine
}
export function movePart(parts: State['parts'], id: Part, by: number): State['parts'] {
  const order = partOrder(parts)
  const from = order.indexOf(id)
  const to = Math.min(order.length - 1, Math.max(0, from + by))
  order.splice(from, 1)
  order.splice(to, 0, id)
  return { ...parts, order }
}
export const flip = (list: string[], id: string): string[] => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

export const TABS = [
  { id: 'gym', name: 'Gym' },
  { id: 'food', name: 'Food' },
  { id: 'study', name: 'Study' },
  { id: 'calendar', name: 'Calendar' },
] as const

/** Two weeks of a part without a single entry says enough. */
const QUIET = 14
/** When each part was last used. Parts that log nothing, like history, are never in here. */
function lastUse(s: State): Partial<Record<Part, Day[]>> {
  const days = Object.entries(s.days)
  const where = (has: (d: State['days'][string]) => unknown) => days.filter(([, d]) => has(d)).map(([day]) => day)
  return {
    sleep: where((d) => d.sleep),
    weight: where((d) => d.weight),
    water: where((d) => d.water),
    food: s.foods.filter((f) => f.source !== 'supplement').map((f) => f.date),
    habits: where((d) => d.habits?.length),
    study: s.studied.map((x) => x.date),
    mood: where((d) => d.mood ?? d.energy),
    sore: where((d) => d.sore),
    notes: where((d) => d.notes?.length),
  }
}
/**
 * Parts of Today worth hiding: on, and empty for two weeks, for someone who did use the app in that time. Asks once in
 * a while, never in the first two weeks, and never about the workout.
 */
export function unused(s: State, today: Day): Part[] {
  const since = addDays(today, -QUIET)
  if (s.parts.asked && s.parts.asked > addDays(today, -60)) return []
  const use = lastUse(s)
  const all = [...Object.values(use).flat(), ...s.sessions.map((x) => x.date)]
  const busy = new Set(all.filter((d) => d > since && d <= today))
  if (busy.size < 4 || !all.some((d) => d <= since)) return []
  return PARTS.map((p) => p.id).filter((id) => use[id] && !s.parts.off.includes(id) && !use[id].some((d) => d > since))
}
/** Hides them, and takes their section out of the app bar too. */
export const hide = (s: State, ids: Part[], today: Day): Pick<State, 'parts' | 'tabsOff'> => ({
  parts: { ...s.parts, off: [...new Set([...s.parts.off, ...ids])], asked: today },
  tabsOff: [...new Set([...s.tabsOff, ...ids.filter((id) => id === 'food' || id === 'study')])],
})
