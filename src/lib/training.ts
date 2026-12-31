import { equipmentAt, gymById, type EquipmentChecks } from '../data/gyms.ts'
import { exerciseById } from '../data/exercises.ts'
import { buildWorkout, FOCUSES, type Focus, type Variant } from '../data/plan.ts'
import { weekday, weekOf, type Day } from './dates.ts'
import { historyFor, nextSet } from './progression.ts'
import type { CalendarEvent, Entry, Session, State } from './schema.ts'

/** A and B take turns, whatever day it is, so a missed session never breaks the plan. */
export function nextVariant(sessions: Session[], focus: Focus): Variant {
  const last = sessions.filter((s) => s.focus === focus).sort((a, b) => b.startedAt - a.startedAt)[0]
  return last?.variant === 'A' ? 'B' : 'A'
}

export type TodayPlan = { focus: Focus | null; gym: string; event: CalendarEvent | null; done: Session | null; suggested: Focus }

/** The calendar decides first, then the weekly default. */
export function planFor(day: Day, s: Pick<State, 'events' | 'week' | 'gym' | 'sessions'>): TodayPlan {
  const event = s.events.find((e) => e.type === 'workout' && e.date === day && e.focus) ?? null
  const done = s.sessions.filter((x) => x.date === day).at(-1) ?? null
  const usesCalendar = s.events.some((e) => e.type === 'workout' && weekOf(day).includes(e.date))
  const focus = event?.focus ?? (usesCalendar ? null : (s.week[weekday(day)] ?? null))
  const lastDone = (f: Focus) => Math.max(0, ...s.sessions.filter((x) => x.focus === f).map((x) => x.startedAt))
  const suggested = [...FOCUSES].sort((a, b) => lastDone(a) - lastDone(b))[0]!
  return { focus, gym: gymById(event?.gym ?? s.gym).id, event, done, suggested }
}

export function makeEntry(
  exercise: string,
  slot: { slot: string; sets: number; lo: number; hi: number; rest: number },
  sessions: Session[],
  gym: string,
  day: Day,
): Entry {
  const n = nextSet(exercise, slot.lo, slot.hi, slot.sets, historyFor(sessions, exercise, gym), day)
  return {
    exercise,
    slot: slot.slot,
    sets: slot.sets,
    lo: slot.lo,
    hi: slot.hi,
    rest: slot.rest,
    weight: n.weight,
    target: n.target,
    done: [],
  }
}

export function startSession(
  id: string,
  focus: Focus,
  gym: string,
  day: Day,
  now: number,
  sessions: Session[],
  checks: EquipmentChecks,
): Session {
  const variant = nextVariant(sessions, focus)
  return {
    id,
    date: day,
    gym,
    focus,
    variant,
    startedAt: now,
    endedAt: null,
    entries: buildWorkout(focus, variant, equipmentAt(gym, checks)).map((p) => makeEntry(p.exercise.id, p, sessions, gym, day)),
  }
}

/** Moving gyms mid-workout keeps finished sets and re-plans only what is untouched. */
export function moveSession(session: Session, gym: string, sessions: Session[], checks: EquipmentChecks): Session {
  const plan = buildWorkout(session.focus, session.variant, equipmentAt(gym, checks))
  const started = session.entries.filter((e) => e.done.length)
  const rest = plan
    .filter((p) => !started.some((e) => e.slot === p.slot))
    .map((p) => makeEntry(p.exercise.id, p, sessions, gym, session.date))
  return { ...session, gym, entries: [...started, ...rest] }
}

export const entryDone = (e: Entry): boolean => e.done.length >= e.sets
/** First unfinished exercise after `from`, wrapping around. -1 when everything is done. */
export function nextOpen(entries: Entry[], from: number): number {
  for (let i = 1; i <= entries.length; i++) {
    const k = (from + i) % entries.length
    if (!entryDone(entries[k]!)) return k
  }
  return -1
}

export function musclesOf(ids: string[]): { main: Set<string>; also: Set<string> } {
  const main = new Set<string>(ids.flatMap((i) => exerciseById(i).main))
  const also = new Set<string>(ids.flatMap((i) => exerciseById(i).also).filter((m) => !main.has(m)))
  return { main, also }
}
