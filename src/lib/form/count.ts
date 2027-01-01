import { angle, at, type Frame, type Side } from './measure.ts'

/** Where a live count is. `ready` turns true once someone is seen holding the top of a push-up. */
export type Count = { reps: number; ready: boolean; down: boolean; at: number; last: number[]; side: Side }
export const START: Count = { reps: 0, ready: false, down: false, at: 0, last: [], side: 0 }

const STRAIGHT = 145
const BENT = 105
/** Nobody does a push-up faster than this, so a jump in the picture is not one. In seconds. */
const FASTEST = 0.5
const mid = (l: number[]) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]!

/**
 * Counts push-ups while they happen, one picture at a time. A rep is straight arms, bent arms, straight arms again,
 * with the hands in front of the chest the whole way. That last part is what keeps walking up to the phone, or a
 * curl, from counting. Only angles between joints are used, so a picture that arrives sideways counts the same.
 */
export function count(c: Count, f: Frame | null): Count {
  if (!f) return c
  const seen = (s: Side) => Math.min(...(['shoulder', 'elbow', 'wrist', 'hip'] as const).map((n) => at(f, n, s).seen))
  // Stays with one arm unless the other is clearly easier to see.
  const other = (1 - c.side) as Side
  const side = seen(other) > seen(c.side) + 0.2 ? other : c.side
  if (seen(side) < 0.5) return { ...c, last: [] }
  const [shoulder, elbow, wrist, hip] = [at(f, 'shoulder', side), at(f, 'elbow', side), at(f, 'wrist', side), at(f, 'hip', side)]
  const reach = angle(hip, shoulder, wrist)
  if (reach < 50 || reach > 130) return { ...c, side, ready: false, down: false, last: [] }
  // The middle one of three, so one bad picture changes nothing.
  const last = [...(side === c.side ? c.last : []), angle(shoulder, elbow, wrist)].slice(-3)
  const next = { ...c, side, last }
  if (last.length < 3) return next
  const bend = mid(last)
  if (bend >= STRAIGHT) {
    if (!c.ready) return { ...next, ready: true, down: false, at: f.t }
    if (c.down && f.t - c.at >= FASTEST) return { ...next, down: false, reps: c.reps + 1, at: f.t }
    return { ...next, down: false }
  }
  return bend <= BENT && c.ready ? { ...next, down: true } : next
}
