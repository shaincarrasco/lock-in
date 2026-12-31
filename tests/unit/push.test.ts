import { expect, it } from 'vitest'
import { PUSH } from '../../src/data/push.ts'
import { waits } from '../../src/lib/gate.ts'
import { missing } from '../../src/lib/nags.ts'
import { queue } from '../../src/lib/now.ts'
import { facts, push } from '../../src/lib/push.ts'
import { emptyState, readState, type Session, type State } from '../../src/lib/schema.ts'

// A Monday, so the default week says push.
const DAY = '2027-01-04'
const at = (h: number) => new Date(2027, 0, 4, h).getTime()
const done = (date: string, focus: Session['focus'] = 'push'): Session => ({
  id: date,
  date,
  gym: 'depaul-loop',
  focus,
  variant: 'A',
  startedAt: new Date(`${date}T17:00`).getTime(),
  endedAt: new Date(`${date}T18:00`).getTime(),
  entries: [],
})
const state = (s: Partial<State> = {}): State => ({ ...emptyState(), gate: { key: 'k'.repeat(32) }, ...s })
const waiting = (s: State, h: number) => waits(s, at(h)).some(([from, to]) => from <= at(h) && at(h) < to)

it('waits on a workout day until it is saved', () => {
  expect(waiting(state(), 12)).toBe(true)
  expect(waiting(state({ sessions: [done(DAY)] }), 12)).toBe(false)
})
it('never waits at night, on a rest day, an optional day or a day off', () => {
  expect(waiting(state(), 2)).toBe(false)
  expect(waiting(state({ week: [null, 'pull', 'legs', null, null, null, null] }), 12)).toBe(false)
  expect(waiting(state({ days: { [DAY]: { off: true } } }), 12)).toBe(false)
  const event = {
    id: 'e',
    type: 'workout' as const,
    title: 'Push',
    date: DAY,
    start: '17:00',
    end: '18:00',
    location: '',
    focus: 'push' as const,
  }
  expect(waiting(state({ events: [event] }), 12)).toBe(true)
  expect(waiting(state({ events: [{ ...event, optional: true }] }), 12)).toBe(false)
})
it('a workout at home counts like any other', () =>
  expect(waiting(state({ sessions: [{ ...done(DAY, 'legs'), gym: 'home-bars' }] }), 12)).toBe(false))
it('is off unless someone turned it on, and never reaches further than a week', () => {
  expect(waits(state({ gate: null }), at(12))).toEqual([])
  expect(waits(state(), at(12)).at(-1)![1]).toBeLessThanOrEqual(at(0) + 7 * 86_400_000 + 3_600_000)
})
it('a day off stops the workout reminder too', () => {
  const s = state({ days: { [DAY]: { off: true } } })
  expect(missing(s, DAY, 1200).map((m) => m.id)).not.toContain('workout')
  expect(queue(s, DAY, 1200)).not.toContain('workout')
})

it('says one thing all day, and moves on when a reminder repeats', () => {
  const s = state()
  expect(push(s, DAY, 'workout')).toBe(push(s, DAY, 'workout'))
  expect(new Set([0, 1, 2, 3].map((n) => push(s, DAY, 'workout', n))).size).toBeGreaterThan(1)
  expect(push({ ...s, drive: { tone: 'off', why: 'x' } }, DAY, 'workout')).toBeNull()
})
it('brings their own reason back', () => {
  const s = state({ drive: { tone: 'kind', why: 'To hike with my sister' } })
  const said = Array.from({ length: 40 }, (_, n) => push(s, DAY, 'workout', n))
  expect(said).toContain('Your reason: To hike with my sister')
})
it('only says what the log shows', () => {
  expect(facts(state(), DAY, 'workout')).toEqual([])
  const s = state({ sessions: [done('2026-12-28')] })
  expect(facts(s, DAY, 'workout')).toEqual(['It has been a while. Today is the one that restarts it.'])
  const good = state({ sessions: [done('2026-12-29'), done('2027-01-04'), done('2027-01-05')] })
  expect(facts(good, '2027-01-06', 'rest')).toEqual(['2 workouts this week, more than all of last week.'])
})
it('every line is short, plain and never about how a body looks', () => {
  for (const tone of Object.values(PUSH))
    for (const line of Object.values(tone).flat()) {
      expect(line.length).toBeLessThan(80)
      expect(line).not.toMatch(/!|—|\b(fat|skinny|ugly|lazy ass|burn off|cheat|earn your food)\b/i)
    }
})
it('an old save opens with these at their starting point', () => {
  const { drive: _d, gate: _g, ...old } = emptyState()
  const { state: s, damaged } = readState(old)
  expect(damaged).toBe(false)
  expect(s.gate).toBeNull()
  expect(s.drive.tone).toBe('straight')
})
