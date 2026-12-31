import { addDays, toMin, type Day } from './dates.ts'
import type { CalendarEvent } from './schema.ts'

export const byTime = (a: CalendarEvent, b: CalendarEvent): number =>
  a.date.localeCompare(b.date) || (a.start ?? '').localeCompare(b.start ?? '') || a.title.localeCompare(b.title)

export const eventsOn = (events: CalendarEvent[], day: Day): CalendarEvent[] => events.filter((e) => e.date === day).sort(byTime)

export const nextEvent = (events: CalendarEvent[], day: Day, nowMin: number): CalendarEvent | null =>
  eventsOn(events, day).find((e) => e.start && toMin(e.end ?? e.start) > nowMin) ?? null

export type Placed = { event: CalendarEvent; top: number; height: number; lane: number; lanes: number }

/** Lays timed events on a day grid, in minutes. Events that overlap share the width. */
export function layout(events: CalendarEvent[]): Placed[] {
  const timed = events
    .filter((e) => e.start)
    .map((event) => {
      const top = toMin(event.start!)
      const end = event.end ? toMin(event.end) : top + 30
      // An end before the start runs past midnight; show it to the end of the day.
      return { event, top, height: Math.max(20, (end > top ? end : 1440) - top), lane: 0, lanes: 1 }
    })
    .sort((a, b) => a.top - b.top || b.height - a.height)
  let cluster: Placed[] = []
  let clusterEnd = -1
  const close = () => {
    const lanes = Math.max(0, ...cluster.map((p) => p.lane + 1))
    for (const p of cluster) p.lanes = lanes
    cluster = []
  }
  for (const p of timed) {
    if (p.top >= clusterEnd) close()
    const taken = new Set(cluster.filter((q) => q.top + q.height > p.top).map((q) => q.lane))
    while (taken.has(p.lane)) p.lane++
    cluster.push(p)
    clusterEnd = Math.max(clusterEnd, p.top + p.height)
  }
  close()
  return timed
}

/** Copies an event weekly through `until`, inclusive. */
export function repeatWeekly(event: Omit<CalendarEvent, 'id' | 'series'>, until: Day, id: () => string): CalendarEvent[] {
  const series = id()
  const out: CalendarEvent[] = []
  for (let d = event.date; d <= until && out.length < 120; d = addDays(d, 7)) out.push({ ...event, id: id(), series, date: d })
  return out
}

export type Scope = 'one' | 'following'
const inScope = (e: CalendarEvent, target: CalendarEvent, scope: Scope) =>
  e.id === target.id || (scope === 'following' && !!target.series && e.series === target.series && e.date >= target.date)

export function editEvent(events: CalendarEvent[], target: CalendarEvent, change: Partial<CalendarEvent>, scope: Scope): CalendarEvent[] {
  const shift = change.date ? dayShift(target.date, change.date) : 0
  return events.map((e) => (inScope(e, target, scope) ? { ...e, ...change, id: e.id, series: e.series, date: addDays(e.date, shift) } : e))
}
const dayShift = (a: Day, b: Day) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

export const removeEvent = (events: CalendarEvent[], target: CalendarEvent, scope: Scope): CalendarEvent[] =>
  events.filter((e) => !inScope(e, target, scope))
