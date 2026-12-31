import { EXERCISES, type Exercise, type Muscle, type Slot } from './exercises.ts'
import type { Train } from '../lib/schema.ts'
import type { Equipment } from './gyms.ts'

export const FOCUSES = ['push', 'pull', 'legs'] as const
export type Focus = (typeof FOCUSES)[number]
export type Variant = 'A' | 'B'

export const FOCUS_INFO: Record<Focus, { name: string; muscles: string }> = {
  push: { name: 'Push', muscles: 'Chest, shoulders and triceps' },
  pull: { name: 'Pull', muscles: 'Back, rear shoulders and biceps' },
  legs: { name: 'Legs', muscles: 'Quads, hamstrings, glutes and calves' },
}

/** What each day works hardest. Rear shoulders on pull day are light enough to leave out. */
export const FOCUS_MUSCLES: Record<Focus, Muscle[]> = {
  push: ['chest', 'deltoids', 'triceps'],
  pull: ['upper-back', 'trapezius', 'biceps', 'forearm'],
  legs: ['quadriceps', 'hamstring', 'gluteal', 'calves', 'abs', 'lower-back'],
}

export type PlannedSlot = { slot: Slot; sets: number; lo: number; hi: number; rest: number; prefer?: string[] }

/**
 * Push, pull, legs twice a week. A days are heavier; B days hit the same muscles with more reps
 * and different angles. A 2024 meta-analysis found splits and full-body routines build the same
 * muscle at equal volume (Ramos-Campo et al., pubmed.ncbi.nlm.nih.gov/38595233), so the split
 * people enjoy is the right one.
 */
export const TEMPLATE: Record<Focus, Record<Variant, PlannedSlot[]>> = {
  push: {
    A: [
      { slot: 'flat-press', sets: 4, lo: 5, hi: 8, rest: 150 },
      { slot: 'incline-press', sets: 3, lo: 8, hi: 10, rest: 120 },
      { slot: 'overhead-press', sets: 3, lo: 6, hi: 10, rest: 120 },
      { slot: 'lateral-raise', sets: 4, lo: 12, hi: 15, rest: 60 },
      { slot: 'overhead-triceps', sets: 3, lo: 10, hi: 12, rest: 75 },
      { slot: 'pushdown', sets: 2, lo: 12, hi: 15, rest: 60 },
    ],
    B: [
      { slot: 'overhead-press', sets: 3, lo: 8, hi: 12, rest: 120, prefer: ['db-shoulder-press', 'machine-shoulder-press'] },
      { slot: 'flat-press', sets: 4, lo: 8, hi: 12, rest: 120, prefer: ['db-bench', 'chest-press', 'cable-press'] },
      { slot: 'fly', sets: 3, lo: 12, hi: 15, rest: 75 },
      { slot: 'lateral-raise', sets: 4, lo: 12, hi: 20, rest: 60, prefer: ['cable-lateral'] },
      { slot: 'pushdown', sets: 3, lo: 10, hi: 15, rest: 60 },
      { slot: 'overhead-triceps', sets: 2, lo: 12, hi: 15, rest: 60, prefer: ['db-overhead-ext'] },
    ],
  },
  pull: {
    A: [
      { slot: 'vertical-pull', sets: 4, lo: 6, hi: 10, rest: 120, prefer: ['pull-up'] },
      { slot: 'row', sets: 4, lo: 6, hi: 10, rest: 120 },
      { slot: 'pullover', sets: 2, lo: 10, hi: 15, rest: 75 },
      { slot: 'rear-delt', sets: 3, lo: 12, hi: 15, rest: 60 },
      { slot: 'curl', sets: 3, lo: 8, hi: 12, rest: 75 },
      { slot: 'hammer-curl', sets: 2, lo: 10, hi: 12, rest: 60 },
    ],
    B: [
      { slot: 'row', sets: 4, lo: 8, hi: 12, rest: 120, prefer: ['supported-row', 'seated-row', 'one-arm-row'] },
      { slot: 'vertical-pull', sets: 3, lo: 8, hi: 12, rest: 120 },
      { slot: 'pullover', sets: 3, lo: 10, hi: 15, rest: 75 },
      { slot: 'rear-delt', sets: 3, lo: 12, hi: 20, rest: 60, prefer: ['reverse-pec-deck', 'db-rear-fly'] },
      { slot: 'curl', sets: 3, lo: 10, hi: 15, rest: 60, prefer: ['cable-curl', 'barbell-curl', 'db-curl'] },
      { slot: 'hammer-curl', sets: 3, lo: 10, hi: 15, rest: 60, prefer: ['rope-curl'] },
    ],
  },
  legs: {
    A: [
      { slot: 'squat', sets: 4, lo: 5, hi: 8, rest: 180 },
      { slot: 'hinge', sets: 3, lo: 8, hi: 10, rest: 150 },
      { slot: 'leg-press', sets: 3, lo: 10, hi: 12, rest: 120 },
      { slot: 'leg-curl', sets: 3, lo: 10, hi: 12, rest: 75 },
      { slot: 'calves', sets: 4, lo: 10, hi: 15, rest: 60 },
      { slot: 'core', sets: 3, lo: 10, hi: 15, rest: 60 },
    ],
    B: [
      { slot: 'squat', sets: 3, lo: 8, hi: 12, rest: 150, prefer: ['hack-squat', 'leg-press-squat'] },
      { slot: 'glutes', sets: 3, lo: 8, hi: 12, rest: 120 },
      { slot: 'single-leg', sets: 3, lo: 8, hi: 10, rest: 90 },
      { slot: 'leg-extension', sets: 3, lo: 12, hi: 15, rest: 60 },
      { slot: 'leg-curl', sets: 3, lo: 12, hi: 15, rest: 60 },
      { slot: 'calves', sets: 4, lo: 12, hi: 15, rest: 60 },
    ],
  },
}

export type PlannedExercise = PlannedSlot & { exercise: Exercise }

const possible = (e: Exercise, equipment: Set<Equipment>) => e.needs.every((n) => equipment.has(n))

/** Every exercise for a slot that this gym can do, best first. */
export function optionsFor(slot: Slot, equipment: Set<Equipment>, prefer: string[] = []): Exercise[] {
  const all = EXERCISES.filter((e) => e.slot === slot && possible(e, equipment))
  const rank = (e: Exercise) => (prefer.includes(e.id) ? prefer.indexOf(e.id) : prefer.length)
  return all.sort((a, b) => rank(a) - rank(b))
}

/** Same movements everywhere; the exercise changes with the equipment. */
export function buildWorkout(focus: Focus, variant: Variant, equipment: Set<Equipment>): PlannedExercise[] {
  return TEMPLATE[focus][variant].flatMap((s) => {
    const exercise = optionsFor(s.slot, equipment, s.prefer)[0]
    return exercise ? [{ ...s, exercise }] : []
  })
}

/** Short drops the last two exercises and never goes past 3 sets. Long adds a set to each. */
export function shape<T extends { sets: number }>(slots: T[], length: Train['length']): T[] {
  if (length === 'long') return slots.map((s) => ({ ...s, sets: s.sets + 1 }))
  if (length === 'short') return slots.slice(0, Math.max(3, slots.length - 2)).map((s) => ({ ...s, sets: Math.min(3, s.sets) }))
  return slots
}

/** Rough session length: about 45 seconds a set, its rest, and two minutes to change stations. */
export const estimateMinutes = (slots: { sets: number; rest: number }[]): number =>
  Math.round(slots.reduce((t, s) => t + s.sets * (45 + s.rest) + 120, 0) / 60 / 5) * 5

export function setsPerMuscle(slots: { main: Muscle[]; sets: number }[]): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {}
  for (const s of slots) for (const m of s.main) out[m] = (out[m] ?? 0) + s.sets
  return out
}
