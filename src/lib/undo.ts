import type { CalendarEvent, DayLog } from './schema.ts'

/** Takes back one change to a day and leaves everything logged since. */
export function undoDay(before: DayLog, after: DayLog, now: DayLog): DayLog {
  const out: DayLog = { ...now }
  if (before.water !== after.water) out.water = Math.max(0, (now.water ?? 0) - ((after.water ?? 0) - (before.water ?? 0)))
  for (const k of ['sleep', 'weight', 'mood', 'energy'] as const) if (before[k] !== after[k]) out[k] = before[k]
  if (before.notes !== after.notes) {
    const had = new Set(before.notes?.map((n) => n.id))
    const has = new Set(after.notes?.map((n) => n.id))
    const kept = (now.notes ?? []).filter((n) => had.has(n.id) || !has.has(n.id))
    out.notes = [...kept, ...(before.notes ?? []).filter((n) => !has.has(n.id))].sort((a, b) => a.at - b.at)
  }
  return out
}

/** Takes back one calendar change and leaves every other event as it is now. */
export function undoEvents(before: CalendarEvent[], after: CalendarEvent[], now: CalendarEvent[]): CalendarEvent[] {
  const was = new Map(before.map((e) => [e.id, e]))
  const is = new Map(after.map((e) => [e.id, e]))
  const touched = new Set([...was.keys(), ...is.keys()].filter((id) => was.get(id) !== is.get(id)))
  return [...now.filter((e) => !touched.has(e.id)), ...before.filter((e) => touched.has(e.id))]
}
