import { toast } from 'sonner'
import { today } from '../../lib/dates.ts'
import type { Focus } from '../../data/plan.ts'
import type { Entry, Session } from '../../lib/schema.ts'
import { getState, newId, setState } from '../../lib/store.ts'
import { asPlanned, makeEntry, moveSession, startSession } from '../../lib/training.ts'
import { go } from '../../ui/hooks.ts'
import { armBeep } from './beep.ts'

export function begin(focus: Focus, gym: string): void {
  armBeep()
  if (!getState().active)
    setState((s) => ({ active: startSession(newId(), focus, gym, today(), Date.now(), s.sessions, s.checks), restUntil: null }))
  go('workout')
}
const change = (f: (a: Session) => Session) => setState((s) => (s.active ? { active: f(s.active) } : {}))
export const changeEntry = (i: number, f: (e: Entry) => Entry): void =>
  change((a) => ({ ...a, entries: a.entries.map((e, k) => (k === i ? f(e) : e)) }))

export function logSet(i: number, reps: number): void {
  const now = Date.now()
  setState((s) => {
    const a = s.active
    const e = a?.entries[i]
    if (!a || !e) return {}
    const entries = a.entries.map((x, k) => (k === i ? { ...x, done: [...x.done, { weight: x.weight, reps, at: now }] } : x))
    const finished = entries.every((x) => x.done.length >= x.sets)
    return { active: { ...a, entries }, restUntil: finished ? null : now + e.rest * 1000 }
  })
}
export const undoSet = (i: number): void => {
  changeEntry(i, (e) => ({ ...e, done: e.done.slice(0, -1) }))
  setState(() => ({ restUntil: null }))
}
export const swapExercise = (i: number, exercise: string): void =>
  setState((s) => {
    const a = s.active
    const e = a?.entries[i]
    if (!a || !e) return {}
    const fresh = makeEntry(exercise, asPlanned(e, a), s.sessions, a.gym, a.date)
    // Finished sets stay with the exercise they were done on.
    const kept = e.done.length
      ? [
          { ...e, sets: e.done.length },
          { ...fresh, sets: Math.max(1, e.sets - e.done.length) },
        ]
      : [fresh]
    return { active: { ...a, entries: a.entries.flatMap((x, k) => (k === i ? kept : [x])) } }
  })
export const removeExercise = (i: number): void => change((a) => ({ ...a, entries: a.entries.filter((_, k) => k !== i) }))
export const switchGym = (gym: string): void =>
  setState((s) => ({ gym, ...(s.active && s.active.gym !== gym && { active: moveSession(s.active, gym, s.sessions, s.checks) }) }))

export function finish(): void {
  setState((s) => {
    const a = s.active
    if (!a) return {}
    const entries = a.entries.filter((e) => e.done.length)
    return {
      active: null,
      restUntil: null,
      sessions: entries.length
        ? [...s.sessions, { ...a, entries, endedAt: Math.max(...entries.flatMap((e) => e.done.map((d) => d.at))) }]
        : s.sessions,
    }
  })
}
export function discard(): void {
  const before = getState().active
  setState(() => ({ active: null, restUntil: null }))
  go('gym')
  toast('Workout deleted', {
    action: {
      label: 'Undo',
      onClick: () => {
        if (!getState().active) setState(() => ({ active: before }))
        go('workout')
      },
    },
  })
}
