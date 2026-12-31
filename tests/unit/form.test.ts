import { expect, it } from 'vitest'
import { EXERCISES } from '../../src/data/exercises.ts'
import { judge } from '../../src/lib/form/judge.ts'
import { liftById, liftFor } from '../../src/lib/form/lifts.ts'
import { angle, findReps, J, type Frame, type Joint } from '../../src/lib/form/measure.ts'

const rad = Math.PI / 180
type Pose = { shin: number; thigh: number; chest: number; heel?: number; turn?: number }
/** A stick figure seen from the side. Angles in degrees: shin and chest from upright, thigh from level. */
function figure(t: number, { shin, thigh, chest, heel = 0, turn = 0.05 }: Pose, seen = 0.95): Frame {
  const ankle = { x: 0.5, y: 0.9 }
  const knee = { x: ankle.x + 0.2 * Math.sin(shin * rad), y: ankle.y - 0.2 * Math.cos(shin * rad) }
  const hip = { x: knee.x - 0.2 * Math.cos(thigh * rad), y: knee.y - 0.2 * Math.sin(thigh * rad) }
  const shoulder = { x: hip.x + 0.26 * Math.sin(chest * rad), y: hip.y - 0.26 * Math.cos(chest * rad) }
  const at: Record<string, { x: number; y: number }> = {
    ankle,
    knee,
    hip,
    shoulder,
    ear: { x: shoulder.x, y: shoulder.y - 0.08 },
    elbow: { x: shoulder.x, y: shoulder.y + 0.13 },
    wrist: { x: shoulder.x, y: shoulder.y + 0.26 },
    heel: { x: 0.48, y: 0.92 - heel },
    toe: { x: 0.58, y: 0.92 },
  }
  const joints: Joint[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, seen }))
  for (const [name, p] of Object.entries(at))
    for (const side of [0, 1]) joints[J[name as keyof typeof J] + side] = { x: p.x + (side ? turn * 0.26 : 0), y: p.y, seen }
  return { t, joints }
}
const STAND: Pose = { shin: 3, thigh: 86, chest: 4 }
/** Reps from standing to `low` and back, 12 frames a second. */
function set(low: Pose, reps = 3, more: Partial<Pose> = {}): Frame[] {
  const out: Frame[] = []
  const mix = (a: number, b: number, k: number) => a + (b - a) * k
  for (let i = 0; i <= reps * 36; i++) {
    const k = (1 - Math.cos((i / 36) * 2 * Math.PI)) / 2
    out.push(
      figure(i / 12, {
        shin: mix(STAND.shin, low.shin, k),
        thigh: mix(STAND.thigh, low.thigh, k),
        chest: mix(STAND.chest, low.chest, k),
        heel: (low.heel ?? 0) * k,
        ...more,
      }),
    )
  }
  return out
}
const squat = liftById('squat')!
const grades = (frames: Frame[]) => Object.fromEntries(judge(frames, squat).tips.map((t) => [t.id, t.grade]))

it('a clean set of squats passes, and every rep is counted', () => {
  const frames = set({ shin: 30, thigh: 2, chest: 35 }, 5)
  expect(judge(frames, squat).reps).toHaveLength(5)
  expect(grades(frames)).toEqual({ depth: 'good', chest: 'good', together: 'good', heels: 'good' })
})
it('names what is wrong, and only that', () => {
  expect(grades(set({ shin: 25, thigh: 38, chest: 28 }))).toMatchObject({ depth: 'fix', chest: 'good' })
  expect(grades(set({ shin: 12, thigh: 4, chest: 60 }))).toMatchObject({ depth: 'good', chest: 'fix' })
  expect(grades(set({ shin: 30, thigh: 4, chest: 34, heel: 0.05 }))).toMatchObject({ heels: 'fix', depth: 'good' })
})
it('puts the worst first', () => expect(judge(set({ shin: 25, thigh: 38, chest: 28 }), squat).tips[0]!.id).toBe('depth'))
it('a half turned body is never called wrong, and a front view is not judged', () => {
  const low = { shin: 12, thigh: 38, chest: 60 }
  const half = judge(set(low, 3, { turn: 0.45 }), squat)
  expect(half.note).toMatch(/rough/)
  expect(half.tips.map((t) => t.grade)).not.toContain('fix')
  const front = judge(set(low, 3, { turn: 0.9 }), squat)
  expect(front.tips).toEqual([])
  expect(front.reps).toHaveLength(3)
})
it('says so when there is nothing to judge', () => {
  expect(judge([], squat).note).toMatch(/Nobody/)
  expect(
    judge(
      Array.from({ length: 40 }, (_, i) => figure(i / 12, STAND)),
      squat,
    ).note,
  ).toMatch(/No full rep/)
  const hidden = set({ shin: 30, thigh: 2, chest: 35 }).map((f) => ({ ...f, joints: f.joints.map((j) => ({ ...j, seen: 0.2 })) }))
  expect(judge(hidden, squat).note).toMatch(/hidden/)
})
it('counts a lift that starts at the bottom, and ignores wobble', () => {
  // From the bottom to the bottom four times, then up once more: five times to the top.
  const wave = (n: number) => Array.from({ length: n * 20 + 10 }, (_, i) => 120 - 60 * Math.cos((i / 20) * 2 * Math.PI) + (i % 3))
  expect(findReps(wave(4))).toHaveLength(5)
  expect(findReps(Array.from({ length: 60 }, (_, i) => 170 + (i % 7)))).toEqual([])
})
it('angles', () => {
  const p = (x: number, y: number) => ({ x, y, seen: 1 })
  expect(angle(p(0, 0), p(0, 1), p(1, 1))).toBeCloseTo(90)
  expect(angle(p(0, 0), p(0, 1), p(0, 2))).toBeCloseTo(180)
})
it('every exercise with a form check exists', () => {
  const covered = EXERCISES.filter((e) => liftFor(e.id)).map((e) => e.id)
  expect(covered).toContain('back-squat')
  expect(covered.length).toBeGreaterThan(20)
})
