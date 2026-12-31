import { afterEach, expect, it } from 'vitest'
import { exerciseById, setOwnMoves } from '../../src/data/exercises.ts'
import { shape } from '../../src/data/plan.ts'
import { movePart, partOrder, PARTS } from '../../src/lib/layout.ts'
import { missing } from '../../src/lib/nags.ts'
import { parseQuick } from '../../src/lib/quicklog.ts'
import { emptyState, readState } from '../../src/lib/schema.ts'
import { moveSession, startSession } from '../../src/lib/training.ts'
import { body, fit, fromBody, fromLift, lift, setUnits } from '../../src/lib/units.ts'

afterEach(() => {
  setUnits('us')
  setOwnMoves([])
})

it('typed kilos come back as typed, and suggested weights can be loaded', () => {
  setUnits('metric')
  for (const kg of [1.25, 20, 22.5, 60, 62.5, 100, 142.5]) expect(lift(fromLift(kg))).toBe(kg)
  for (const kg of [48.3, 72.5, 101.9]) expect(body(fromBody(kg))).toBe(kg)
  for (const pounds of [45, 135, 137.3, 225]) expect(lift(fit(pounds, 5)) % 2.5).toBe(0)
  for (const e of startSession('s', 'push', 'blink-evanston', '2026-05-13', 1, [], {}).entries)
    expect(lift(e.weight) % (exerciseById(e.exercise).step / 2)).toBeCloseTo(0)
})
it('pounds are left exactly alone', () => {
  expect(fit(137.3, 5)).toBe(137.3)
  expect(lift(137.3)).toBe(137.3)
})
it('a bare number in the quick line uses the units on screen', () => {
  expect(parseQuick('water 500', true)).toEqual({ kind: 'water', oz: 17 })
  expect(parseQuick('weight 80', true)).toEqual({ kind: 'weight', lb: 176.4 })
  expect(parseQuick('weight 176 lb', true)).toEqual({ kind: 'weight', lb: 176 })
})
it('short and long workouts keep the main lifts', () => {
  const plan = [4, 3, 3, 4, 3, 2].map((sets, i) => ({ sets, i }))
  expect(shape(plan, 'short').map((s) => s.sets)).toEqual([3, 3, 3, 3])
  expect(shape(plan, 'long').map((s) => s.sets)).toEqual([5, 4, 4, 5, 4, 3])
})
it('parts keep their order, and a new one slots in', () => {
  const parts = movePart({ order: [], off: [] }, 'water', -3)
  expect(partOrder(parts)[0]).toBe('water')
  expect(partOrder({ order: ['food', 'nonsense', 'workout'], off: [] })).toHaveLength(PARTS.length)
})
it('a part that is off never asks', () => {
  const s = { ...emptyState(), parts: { order: [], off: ['sleep', 'weight'] } }
  expect(missing(s, '2026-05-13', 700).map((m) => m.id)).not.toContain('sleep')
})
it('a save from before any of this opens as it was', () => {
  const { look: _l, train: _t, parts: _p, tabsOff: _o, moves: _m, ...old } = { ...emptyState(), gym: 'ymca-evanston' }
  const { state, damaged } = readState(old)
  expect(damaged).toBe(false)
  expect(state).toMatchObject({ gym: 'ymca-evanston', look: { units: 'us', color: 'blue' }, train: { how: 'keys' } })
})
it('your own exercise stays when the gym changes', () => {
  setOwnMoves([{ id: 'own-1', name: 'Sled push', main: 'quadriceps', load: 'total' }])
  const s = startSession('s', 'legs', 'blink-evanston', '2026-05-13', 1, [], {})
  const mine = { ...s.entries[0]!, exercise: 'own-1', slot: 'own' }
  const moved = moveSession({ ...s, entries: [...s.entries, mine] }, 'home-dumbbell', [], {})
  expect(moved.entries.map((e) => e.exercise)).toContain('own-1')
})

it('a gym someone adds works everywhere, and lives on in old workouts after it is removed', async () => {
  const { allGyms, equipmentAt, gymById, setOwnGyms } = await import('../../src/data/gyms.ts')
  setOwnGyms([
    { id: 'gym-a', name: 'Corner gym', from: 'dumbbells' },
    { id: 'gym-b', name: 'Old gym', from: 'full', gone: true },
  ])
  expect(allGyms()[0]!.short).toBe('Corner gym')
  expect(allGyms().map((g) => g.id)).not.toContain('gym-b')
  expect(gymById('gym-b').short).toBe('Old gym')
  expect(equipmentAt('gym-a', { 'gym-a': { cables: true } })).toEqual(new Set(['dumbbells', 'dumbbell', 'bench', 'cables']))
  expect(gymById('never-heard-of-it').id).toBe('full-gym')
  setOwnGyms([])
})
