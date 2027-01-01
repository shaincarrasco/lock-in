import { expect, it } from 'vitest'
import { count, START } from '../../src/lib/form/count.ts'
import { J, type Frame, type Joint } from '../../src/lib/form/measure.ts'
import { earn, openUntil, waits } from '../../src/lib/gate.ts'
import { planNags } from '../../src/lib/nags.ts'
import { emptyState, readState, type State } from '../../src/lib/schema.ts'

const DAY = '2027-01-04'
const at = (h: number, m = 0) => new Date(2027, 0, 4, h, m).getTime()
const state = (s: Partial<State> = {}): State => ({ ...emptyState(), gate: { key: 'k'.repeat(32) }, ...s })
const waiting = (s: State, t: number) => waits(s, t).some(([from, to]) => from <= t && t < to)
const DEG = Math.PI / 180

/** Someone side on. `bend` is the elbow, `reach` the angle between arm and body, `turn` rolls the whole picture. */
function pose(t: number, bend: number, reach = 80, turn = 0, seen = 1): Frame {
  const roll = (x: number, y: number): Joint => ({
    x: 0.5 + x * Math.cos(turn * DEG) - y * Math.sin(turn * DEG),
    y: 0.5 + x * Math.sin(turn * DEG) + y * Math.cos(turn * DEG),
    seen,
  })
  const joints: Joint[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, seen: 0 }))
  // The wrist sits `long` from the shoulder, and the elbow on the way, off to the side.
  const long = 0.3 * Math.sin((bend / 2) * DEG)
  const off = 0.15 * Math.cos((bend / 2) * DEG)
  const [dx, dy] = [Math.cos(reach * DEG), Math.sin(reach * DEG)]
  joints[J.shoulder] = roll(0, 0)
  joints[J.hip] = roll(0.3, 0)
  joints[J.wrist] = roll(dx * long, dy * long)
  joints[J.elbow] = roll((dx * long) / 2 - dy * off, (dy * long) / 2 + dx * off)
  return { t, joints }
}
/** One set at 10 pictures a second, `each` seconds a rep. */
const set = (reps: number, o: { low?: number; each?: number; reach?: number; turn?: number } = {}) => {
  const { low = 75, each = 1.5, reach = 80, turn = 0 } = o
  return Array.from({ length: Math.round((reps * each + 1) * 10) }, (_, i) => {
    const t = i / 10
    const depth = t < 0.5 || t > reps * each + 0.5 ? 0 : (1 - Math.cos(((t - 0.5) / each) * 2 * Math.PI)) / 2
    return pose(t, 165 - (165 - low) * depth, reach, turn)
  })
}
const total = (frames: (Frame | null)[]) => frames.reduce(count, START).reps

it('counts each push-up once, also when the picture arrives sideways', () => {
  expect(total(set(8))).toBe(8)
  expect(total(set(8, { turn: 90 }))).toBe(8)
  expect(total(set(5, { each: 3 }))).toBe(5)
})
it('does not count half ones, a curl, or someone it cannot see', () => {
  expect(total(set(8, { low: 125 }))).toBe(0)
  expect(total(set(8, { reach: 15 }))).toBe(0)
  expect(total(set(8).map((f) => ({ ...f, joints: f.joints.map((j) => ({ ...j, seen: 0.2 })) })))).toBe(0)
})
it('is not fooled by single bad pictures or by losing someone for a moment', () => {
  const hold = Array.from({ length: 40 }, (_, i) => pose(i / 10, i % 10 === 5 ? 60 : 165))
  expect(total(hold)).toBe(0)
  expect(total(set(6).map((f, i) => (i % 15 === 0 ? null : f)))).toBe(6)
})

it('opens for a minute a push-up, then waits again by itself', () => {
  const s = state({ days: { [DAY]: earn({ water: 8 }, 12, at(12)) } })
  expect(s.days[DAY]).toEqual({ water: 8, pushups: { count: 12, until: at(12, 12) } })
  expect(waiting(s, at(12, 11))).toBe(false)
  expect(openUntil(s, at(12, 11))).toBe(at(12, 12))
  expect(waiting(s, at(12, 12))).toBe(true)
  expect(openUntil(s, at(12, 12))).toBeNull()
  // What was sent at noon already says when to lock again.
  expect(waits(s, at(12))[0]![0]).toBe(at(12, 12))
})
it('adds to minutes that are left, and starts over from now when none are', () => {
  const one = earn({}, 10, at(12))
  expect(earn(one, 5, at(12, 4)).pushups).toEqual({ count: 15, until: at(12, 15) })
  expect(earn(one, 5, at(14)).pushups).toEqual({ count: 15, until: at(14, 5) })
})
it('never sends a wait that ends before it starts', () => {
  const s = state({ days: { [DAY]: earn({}, 90, at(23)) } })
  for (const [from, to] of waits(s, at(23))) expect(from).toBeLessThan(to)
  expect(waiting(s, at(23, 59))).toBe(false)
})
it('says when the minutes are up, but only if something locks then', () => {
  const nag = { ...emptyState().nag, on: true }
  const up = (s: State) => planNags(s, at(12)).filter((n) => n.title === 'Your minutes are up')
  const days = { [DAY]: earn({}, 12, at(12)) }
  expect(up(state({ nag, days })).map((n) => n.at)).toEqual([at(12, 12)])
  expect(up(state({ nag, days, gate: null }))).toEqual([])
  expect(up(state({ nag, days: { [DAY]: { ...days[DAY], off: true } } }))).toEqual([])
})
it('keeps push-ups through a save, and reads saves from before them', () => {
  const s = state({ days: { [DAY]: earn({}, 3, at(12)) } })
  expect(readState(JSON.parse(JSON.stringify(s))).state.days[DAY]!.pushups!.count).toBe(3)
  expect(readState(JSON.parse(JSON.stringify(state({ days: { [DAY]: { water: 8 } } })))).damaged).toBeFalsy()
})
