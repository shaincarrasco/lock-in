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
