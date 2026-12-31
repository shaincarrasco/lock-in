import { exerciseById } from '../data/exercises.ts'
import { diffDays, type Day } from './dates.ts'
import type { LoggedSet, Session } from './schema.ts'

export type Past = { date: Day; sets: LoggedSet[]; lo?: number; hi?: number }
export type Next = { weight: number; target: number; why: string; isNew: boolean }

/** Finished sets of one exercise, newest first. Machine history stays with its gym. */
export function historyFor(sessions: Session[], exerciseId: string, gym: string): Past[] {
  const { perGym } = exerciseById(exerciseId)
  return sessions
    .filter((s) => !perGym || s.gym === gym)
    .flatMap((s) => {
      const entries = s.entries.filter((e) => e.exercise === exerciseId)
      const sets = entries.flatMap((e) => e.done)
      return sets.length ? [{ date: s.date, sets, lo: entries[0]!.lo, hi: entries[0]!.hi, at: s.startedAt }] : []
    })
    .sort((a, b) => b.at - a.at)
    .map(({ date, sets, lo, hi }) => ({ date, sets, lo, hi }))
}

const topWeight = (p: Past) => Math.max(...p.sets.map((s) => s.weight))
const averageAt = (p: Past, w: number) => {
  const reps = p.sets.filter((s) => s.weight === w).map((s) => s.reps)
  return reps.reduce((t, r) => t + r, 0) / reps.length
}

/** Day A may use 6 to 10 reps and day B 8 to 12. Each range follows its own weights once it has some. */
export function sameRange(history: Past[], lo: number, hi: number): Past[] {
  const same = history.filter((p) => p.lo === undefined || (p.lo === lo && p.hi === hi))
  return same.length ? same : history
}

/**
 * Double progression: earn every rep in the range, then add weight.
 * The first rule that matches wins.
 */
export function nextSet(exerciseId: string, lo: number, hi: number, planned: number, everything: Past[], day: Day): Next {
  const e = exerciseById(exerciseId)
  const history = sameRange(everything, lo, hi)
  const last = history[0]
  if (!last) return { weight: e.start, target: lo, why: 'First time. Pick a weight you could lift for a few extra reps.', isNew: true }

  const w = topWeight(last)
  const work = last.sets.filter((s) => s.weight === w)
  const down = (x: number) => Math.max(e.load === 'added' ? 0 : e.step, Math.floor(x / e.step) * e.step)
  const reps = work.map((s) => s.reps)
  const lightest = Math.min(...reps)
  const missed = reps.filter((r) => r < lo).length
  const base = { isNew: false }

  if (diffDays(everything[0]!.date, day) >= 21) return { ...base, weight: down(w * 0.9), target: lo, why: 'Easing back in after a break.' }
  if (missed >= 2)
    return { ...base, weight: Math.min(w, down(w - e.step)), target: lo, why: 'A little lighter so every set lands in range.' }
  if (missed === 1) return { ...base, weight: w, target: lo, why: 'Same weight. Get every set into range.' }
  // Adding weight needs most of the planned sets, not one good one.
  if (lightest >= hi && work.length >= Math.ceil(planned / 2)) {
    if (e.load === 'added' && w === 0)
      return { ...base, weight: 0, target: lightest + 1, why: 'Top of the range. Add a rep, or add weight.' }
    return { ...base, weight: w + e.step, target: lo, why: `You hit ${hi} on every set, so it goes up.` }
  }
  const [a, b, c] = history
  if (a && b && c && [b, c].every((p) => topWeight(p) === w) && averageAt(a, w) <= averageAt(b, w) && averageAt(b, w) <= averageAt(c, w))
    return { ...base, weight: down(w * 0.9), target: lo, why: 'Stuck for three sessions. Drop back and build up again.' }
  return { ...base, weight: w, target: Math.min(hi, lightest + 1), why: 'Same weight, one more rep than last time.' }
}

/** Nothing heavier here, so earn more reps with the heaviest there is. */
export function capped(next: Next, heaviest: number | undefined, history: Past[]): Next {
  if (heaviest === undefined || next.weight <= heaviest) return next
  const at = history.find((p) => p.sets.some((s) => s.weight >= heaviest - 2))
  const reps = at ? Math.min(...at.sets.filter((s) => s.weight >= heaviest - 2).map((s) => s.reps)) + 1 : next.target
  return { ...next, weight: heaviest, target: Math.min(100, Math.max(next.target, reps)), why: 'That is the heaviest here, so add a rep.' }
}

/** Estimated one-rep max (Epley), for comparing sets with different reps. */
export const oneRepMax = (weight: number, reps: number): number => (reps <= 0 ? 0 : reps === 1 ? weight : weight * (1 + reps / 30))

export function isRecord(history: Past[], weight: number, reps: number): boolean {
  if (!history.length || weight <= 0) return false
  const best = Math.max(...history.flatMap((p) => p.sets.map((s) => oneRepMax(s.weight, s.reps))))
  return oneRepMax(weight, reps) > best + 0.01
}
/** Sets times reps times weight. "Each hand" counts both dumbbells. */
export const volume = (s: Session): number =>
  s.entries.reduce(
    (t, e) => t + e.done.reduce((v, x) => v + x.weight * x.reps, 0) * (exerciseById(e.exercise).load === 'each hand' ? 2 : 1),
    0,
  )
