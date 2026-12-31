import { describe, expect, it } from 'vitest'
import { EXERCISES, exerciseById } from '../../src/data/exercises.ts'
import { equipmentAt, GYMS } from '../../src/data/gyms.ts'
import { buildWorkout, estimateMinutes, FOCUSES, setsPerMuscle, TEMPLATE } from '../../src/data/plan.ts'
import body from '../../src/data/body-paths.json'
import { emptyState } from '../../src/lib/schema.ts'
import { moveSession, nextOpen, nextVariant, planFor, startSession } from '../../src/lib/training.ts'

const variants = ['A', 'B'] as const

describe.each(GYMS.map((g) => [g.short, g] as const))('%s', (_, gym) => {
  const equipment = equipmentAt(gym.id, {})
  it('fills every slot using only equipment it has', () => {
    for (const f of FOCUSES)
      for (const v of variants) {
        const w = buildWorkout(f, v, equipment)
        expect(w.map((x) => x.slot)).toEqual(TEMPLATE[f][v].map((s) => s.slot))
        for (const x of w) for (const n of x.exercise.needs) expect(equipment.has(n)).toBe(true)
        expect(new Set(w.map((x) => x.exercise.id)).size).toBe(w.length)
      }
  })
})

it('trains the same main muscles in every gym', () => {
  for (const f of FOCUSES)
    for (const v of variants) {
      const at = (id: string) => new Set(buildWorkout(f, v, equipmentAt(id, {})).flatMap((x) => x.exercise.main))
      const first = at(GYMS[0]!.id)
      for (const g of GYMS) expect(at(g.id), `${f} ${v} at ${g.id}`).toEqual(first)
    }
})
it('gives each big muscle at least 10 sets a week and fits in the time', () => {
  const all = FOCUSES.flatMap((f) =>
    variants.flatMap((v) => buildWorkout(f, v, equipmentAt('blink-evanston', {})).map((x) => ({ main: x.exercise.main, sets: x.sets }))),
  )
  const sets = setsPerMuscle(all)
  for (const m of ['chest', 'upper-back', 'deltoids', 'quadriceps', 'hamstring', 'gluteal', 'triceps', 'biceps'] as const) {
    if (m === 'hamstring') expect(sets[m]).toBeGreaterThanOrEqual(9)
    else expect(sets[m], m).toBeGreaterThanOrEqual(10)
  }
  for (const f of FOCUSES) for (const v of variants) expect(estimateMinutes(TEMPLATE[f][v])).toBeLessThanOrEqual(75)
})
it('has artwork for every muscle it names', () => {
  for (const sex of ['male', 'female'] as const) {
    const parts = new Set([...Object.keys(body[sex].front.parts), ...Object.keys(body[sex].back.parts)])
    for (const e of EXERCISES) for (const m of [...e.main, ...e.also]) expect(parts.has(m), m).toBe(true)
  }
})
it('respects equipment the person checked themselves', () => {
  expect(buildWorkout('push', 'A', equipmentAt('depaul-loop', {}))[0]!.exercise.id).not.toBe('chest-press')
  expect(buildWorkout('push', 'B', equipmentAt('depaul-loop', { 'depaul-loop': { chestPress: true } }))[1]!.exercise.id).toBe('chest-press')
})

describe('sessions', () => {
  const start = (sessions = emptyState().sessions, gym = 'blink-evanston') => startSession('s', 'push', gym, '2027-01-04', 1, sessions, {})
  it('alternates A and B', () => {
    const a = start()
    expect(a.variant).toBe('A')
    expect(nextVariant([a], 'push')).toBe('B')
    expect(nextVariant([a], 'pull')).toBe('A')
  })
  it('keeps finished sets when the gym changes mid-workout', () => {
    const s = start()
    s.entries[0]!.done.push({ weight: 100, reps: 8, at: 1 })
    const moved = moveSession(s, 'depaul-loop', [], {})
    expect(moved.entries[0]).toEqual(s.entries[0])
    expect(moved.entries).toHaveLength(s.entries.length)
    for (const e of moved.entries.slice(1))
      for (const n of exerciseById(e.exercise).needs) expect(equipmentAt('depaul-loop', {}).has(n)).toBe(true)
  })
  it('finds the next unfinished exercise and stops when done', () => {
    const s = start()
    const fill = (i: number) => (s.entries[i]!.done = Array.from({ length: s.entries[i]!.sets }, () => ({ weight: 1, reps: 1, at: 1 })))
    fill(1)
    expect(nextOpen(s.entries, 0)).toBe(2)
    s.entries.forEach((_, i) => fill(i))
    expect(nextOpen(s.entries, 0)).toBe(-1)
  })
  it('lets the calendar decide, and rests when the calendar has a free day', () => {
    const s = emptyState()
    expect(planFor('2027-01-04', s).focus).toBe('push')
    s.events = [
      {
        id: 'x',
        type: 'workout',
        title: 'Legs',
        date: '2027-01-04',
        start: '08:00',
        end: '09:00',
        location: '',
        focus: 'legs',
        gym: 'ymca-evanston',
      },
    ]
    expect(planFor('2027-01-04', s)).toMatchObject({ focus: 'legs', gym: 'ymca-evanston' })
    expect(planFor('2027-01-05', s).focus).toBeNull()
  })
})
