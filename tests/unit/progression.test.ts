import { describe, expect, it } from 'vitest'
import { isRecord, nextSet, type Past } from '../../src/lib/progression.ts'

const past = (date: string, ...sets: [number, number][]): Past => ({ date, sets: sets.map(([weight, reps]) => ({ weight, reps, at: 0 })) })
const next = (...h: Past[]) => nextSet('barbell-row', 6, 10, 3, h, '2027-01-08')

describe('weight for the next session', () => {
  it('starts light with no history', () => expect(next()).toMatchObject({ weight: 95, target: 6, isNew: true }))
  it('adds weight when every set hits the top', () =>
    expect(next(past('2027-01-04', [100, 10], [100, 10], [100, 10]))).toMatchObject({ weight: 105, target: 6 }))
  it('does not add weight after one good set of three', () =>
    expect(next(past('2027-01-04', [100, 10]))).toMatchObject({ weight: 100, target: 10 }))
  it('asks for one more rep mid-range', () =>
    expect(next(past('2027-01-04', [100, 10], [100, 9], [100, 8]))).toMatchObject({ weight: 100, target: 9 }))
  it('holds after one miss', () => expect(next(past('2027-01-04', [100, 7], [100, 6], [100, 5]))).toMatchObject({ weight: 100, target: 6 }))
  it('goes lighter after two misses', () =>
    expect(next(past('2027-01-04', [100, 7], [100, 5], [100, 4]))).toMatchObject({ weight: 95, target: 6 }))
  it('eases in after three weeks off', () =>
    expect(next(past('2026-12-18', [135, 10], [135, 10]))).toMatchObject({ weight: 120, target: 6 }))
  it('backs off when stuck for three sessions', () => {
    const s = (d: string) => past(d, [100, 8], [100, 8], [100, 7])
    expect(next(s('2027-01-04'), s('2027-01-01'), s('2026-12-29'))).toMatchObject({ weight: 90, target: 6 })
  })
  it('never goes below bodyweight or zero', () => {
    expect(nextSet('pull-up', 6, 10, 3, [past('2027-01-04', [0, 3], [0, 2])], '2027-01-08').weight).toBe(0)
    expect(nextSet('db-lateral', 12, 15, 3, [past('2027-01-04', [5, 3], [5, 2])], '2027-01-08').weight).toBe(5)
  })
})
it('spots a record by estimated max, not raw weight', () => {
  const h = [past('2027-01-04', [100, 5])]
  expect(isRecord(h, 100, 6)).toBe(true)
  expect(isRecord(h, 105, 1)).toBe(false)
  expect(isRecord([], 200, 5)).toBe(false)
})
