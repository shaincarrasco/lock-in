import { equipmentAt, gymById, type EquipmentChecks } from '../data/gyms.ts'
import { exerciseById, type Muscle, type Slot } from '../data/exercises.ts'
import { buildWorkout, shape, FOCUS_MUSCLES, FOCUSES, optionsFor, TEMPLATE, type Focus, type Variant } from '../data/plan.ts'
import { weekday, weekOf, type Day } from './dates.ts'
import { capped, historyFor, nextSet } from './progression.ts'
import { fit } from './units.ts'
import type { CalendarEvent, Entry, Session, State, Train } from './schema.ts'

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
  const [lo, hi] = exerciseById(exercise).reps ?? [slot.lo, slot.hi]
  const history = historyFor(sessions, exercise, gym)
  const n = capped(nextSet(exercise, lo, hi, slot.sets, history, day), gymById(gym).heaviest, history)
  return {
    exercise,
    slot: slot.slot,
    sets: slot.sets,
    lo,
    hi,
    rest: slot.rest,
    weight: fit(n.weight, exerciseById(exercise).step),
    target: n.target,
    done: [],
  }
}

/** An entry back on the plan's own rep range, so one exercise's special range never leaks into the next. */
export const asPlanned = (e: Entry, s: Pick<Session, 'focus' | 'variant'>): Entry => {
  const slot = TEMPLATE[s.focus][s.variant].find((x) => x.slot === e.slot)
  return slot ? { ...e, lo: slot.lo, hi: slot.hi } : e
}

/** What today's plan would train that is already sore, and the day that would leave it alone. */
export function soreClash(focus: Focus, sore: readonly string[], sessions: Session[]): { muscles: Muscle[]; instead: Focus | null } | null {
  const hit = (f: Focus) => FOCUS_MUSCLES[f].filter((m) => sore.includes(m))
  const muscles = hit(focus)
  if (!muscles.length) return null
  const lastDone = (f: Focus) => Math.max(0, ...sessions.filter((x) => x.focus === f).map((x) => x.startedAt))
  const free = FOCUSES.filter((f) => !hit(f).length).sort((a, b) => lastDone(a) - lastDone(b))
  return { muscles, instead: free[0] ?? null }
}

export function startSession(
  id: string,
  focus: Focus,
  gym: string,
  day: Day,
  now: number,
  sessions: Session[],
  checks: EquipmentChecks,
  length: Train['length'] = 'normal',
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
    entries: shape(buildWorkout(focus, variant, equipmentAt(gym, checks)), length).map((p) =>
      makeEntry(p.exercise.id, p, sessions, gym, day),
    ),
  }
}

/**
 * Fits a workout in progress to a gym. Finished sets, order and skips stay. A new gym picks its own best
 * exercise for each slot not started yet. The same gym only replaces what its equipment can no longer do.
 */
export function moveSession(session: Session, gym: string, sessions: Session[], checks: EquipmentChecks): Session {
  const equipment = equipmentAt(gym, checks)
  const moved = gym !== session.gym
  const plan = buildWorkout(session.focus, session.variant, equipment).map((p) => ({ slot: p.slot as string, exercise: p.exercise }))
  const can = (e: Entry) => exerciseById(e.exercise).needs.every((n) => equipment.has(n))
  const stays = (e: Entry) => e.done.length > 0 || e.slot === 'own' || (!moved && can(e))
  const used = new Set(session.entries.filter(stays).map((e) => e.exercise))
  const entries = session.entries.flatMap((e) => {
    if (stays(e)) return [e]
    const options = [...plan.filter((p) => p.slot === e.slot).map((p) => p.exercise), ...optionsFor(e.slot as Slot, equipment)]
    const pick = options.find((x) => !used.has(x.id))
    if (!pick) return []
    used.add(pick.id)
    return [makeEntry(pick.id, asPlanned(e, session), sessions, gym, session.date)]
  })
  return { ...session, gym, entries }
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
