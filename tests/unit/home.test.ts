import { expect, it } from 'vitest'
import { EXERCISES, exerciseById } from '../../src/data/exercises.ts'
import { HOMES } from '../../src/data/gyms.ts'
import { FOCUSES } from '../../src/data/plan.ts'
import { isSpot, routineFor, routineMinutes, SPOT_NAMES, type Spot } from '../../src/data/recovery.ts'
import body from '../../src/data/body-paths.json'
import { queue } from '../../src/lib/now.ts'
import { missing } from '../../src/lib/nags.ts'
import { emptyState, readState, type Session } from '../../src/lib/schema.ts'
import { moveSession, soreClash, startSession } from '../../src/lib/training.ts'

const DAY = '2027-01-04'
const start = (gym: string, sessions: Session[] = []) => startSession('s', 'push', gym, DAY, 1, sessions, {})

it('gives every exercise its own id', () => {
  expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length)
})
it('uses the bars at home when there are some', () => {
  expect(start('home-bars').entries[0]!.exercise).toBe('dip')
  expect(start('home-dumbbell').entries[0]!.exercise).toBe('one-arm-floor-press')
  expect(start('home-floor').entries[0]!.exercise).toBe('push-up')
})
it('never asks for more than the one dumbbell at home, and adds reps instead', () => {
  const past = start('home-dumbbell')
  past.date = '2027-01-01'
  past.variant = 'B'
  past.entries = [{ ...past.entries[0]!, sets: 4, done: Array.from({ length: 4 }, (_, i) => ({ weight: 50, reps: 12, at: i })) }]
  const next = start('home-dumbbell', [past]).entries[0]!
  expect(next.weight).toBe(50)
  expect(next.target).toBe(13)
  for (const h of HOMES)
    if (h.heaviest)
      for (const f of FOCUSES)
        for (const e of startSession('x', f, h.id, DAY, 1, [], {}).entries) expect(e.weight).toBeLessThanOrEqual(h.heaviest)
})
it('goes back to the plan’s reps when a home workout moves to a gym', () => {
  const home = start('home-floor')
  expect([home.entries[0]!.lo, home.entries[0]!.hi]).toEqual([8, 20])
  const gym = moveSession(home, 'blink-evanston', [], {})
  expect([gym.entries[0]!.lo, gym.entries[0]!.hi]).toEqual([5, 8])
  expect(exerciseById(gym.entries[0]!.exercise).id).toBe('bench-press')
})

it('offers a day that spares what is sore', () => {
  expect(soreClash('legs', ['chest'], [])).toBeNull()
  expect(soreClash('legs', ['quadriceps', 'chest'], [])).toEqual({ muscles: ['quadriceps'], instead: 'pull' })
  expect(soreClash('legs', ['quadriceps', 'chest', 'biceps'], [])?.instead).toBeNull()
})
it('has a routine for every sore muscle and none for a joint', () => {
  for (const s of Object.keys(SPOT_NAMES) as Spot[]) {
    const moves = routineFor([s])
    if (['knees', 'ankles', 'feet', 'hands'].includes(s)) expect(moves).toEqual([])
    else expect(moves.length, s).toBe(3)
  }
  const arms = routineFor(['triceps', 'biceps'])
  expect(new Set(arms.map((m) => m.name)).size).toBe(arms.length)
  expect(routineMinutes(arms)).toBe(5)
})
it('can tap every named spot on both bodies', () => {
  for (const sex of ['male', 'female'] as const) {
    const parts = [...Object.keys(body[sex].front.parts), ...Object.keys(body[sex].back.parts)]
    for (const s of Object.keys(SPOT_NAMES)) expect(parts, `${sex} ${s}`).toContain(s)
    expect(parts.filter((p) => !isSpot(p)).every((p) => p === 'head' || p === 'hair')).toBe(true)
  }
})

it('puts the workout first near its time, and the morning questions first before that', () => {
  const s = emptyState()
  expect(queue(s, DAY, 8 * 60).slice(0, 3)).toEqual(['sleep', 'weight', 'workout'])
  expect(queue(s, DAY, 16 * 60)[0]).toBe('workout')
  s.days = { [DAY]: { sleep: 8, weight: 170 } }
  expect(queue(s, DAY, 8 * 60)[0]).toBe('workout')
})
it('asks about soreness only after training, then about recovery in the evening', () => {
  const s = emptyState()
  const sore = (min: number) => missing(s, DAY, min).find((m) => m.id === 'sore')?.short
  expect(sore(1200)).toBeUndefined()
  s.sessions = [{ ...start('home-bars'), date: '2027-01-03' }]
  expect(sore(700)).toBe('Sore?')
  s.days = { [DAY]: { sore: [] } }
  expect(sore(1200)).toBeUndefined()
  s.days = { [DAY]: { sore: ['chest'] } }
  expect(sore(700)).toBeUndefined()
  expect(sore(1200)).toBe('Recovery')
  s.days = { [DAY]: { sore: ['chest'], recovered: true } }
  expect(sore(1200)).toBeUndefined()
})
it('opens a save from before simple mode and soreness', () => {
  const old: Record<string, unknown> = { ...emptyState(), gym: 'dumbbells-only', days: { [DAY]: { water: 20 } } }
  delete old.mode
  const { state, damaged } = readState(old)
  expect(damaged).toBe(false)
  expect(state).toMatchObject({ mode: 'simple', gym: 'dumbbells-only', days: { [DAY]: { water: 20 } } })
})
