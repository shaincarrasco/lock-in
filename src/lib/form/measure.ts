/** One joint. `x` is scaled so that both directions use the height of the picture as 1. `y` grows downward. */
export type Joint = { x: number; y: number; seen: number }
/** The 33 joints of MediaPipe's pose model at one moment. */
export type Frame = { t: number; joints: Joint[] }

export const NOSE = 0
/** The left number of each pair. The right one is always the next. */
export const J = { ear: 7, shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27, heel: 29, toe: 31 } as const
export type Name = keyof typeof J
export type Side = 0 | 1

const DEG = 180 / Math.PI
export const distance = (a: Joint, b: Joint): number => Math.hypot(a.x - b.x, a.y - b.y)
/** The angle at `b`, 180 when straight. */
export function angle(a: Joint, b: Joint, c: Joint): number {
  const one = Math.atan2(a.y - b.y, a.x - b.x)
  const two = Math.atan2(c.y - b.y, c.x - b.x)
  const d = Math.abs(one - two) * DEG
  return d > 180 ? 360 - d : d
}
/** How far a line leans from straight up, in degrees. The sign says which way. */
export const lean = (low: Joint, high: Joint): number => Math.atan2(high.x - low.x, low.y - high.y) * DEG

export const median = (list: number[]): number => {
  const s = [...list].sort((a, b) => a - b)
  return s.length ? s[Math.floor(s.length / 2)]! : NaN
}
export const share = (list: number[], p: number): number => {
  const s = [...list].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * p)))] ?? NaN
}

/** A median of five and then a mean of three: single bad frames vanish, and real turns stay sharp. */
export function smooth(list: number[]): number[] {
  const near = (from: number[], i: number, by: number) => from.slice(Math.max(0, i - by), i + by + 1)
  const calm = list.map((_, i) => median(near(list, i, 2)))
  return calm.map((_, i) => near(calm, i, 1).reduce((t, v) => t + v, 0) / near(calm, i, 1).length)
}

export const at = (f: Frame, name: Name, side: Side): Joint => f.joints[J[name] + side]!

/** The side of the body the camera sees best. */
export function bestSide(frames: Frame[], names: Name[]): { side: Side; seen: number } {
  const seen = (side: Side) => median(frames.map((f) => Math.min(...names.map((n) => at(f, n, side).seen))))
  const [left, right] = [seen(0), seen(1)]
  return left >= right ? { side: 0, seen: left } : { side: 1, seen: right }
}
/** How square the shoulders and hips are to the camera: near 0 from the side, near 1 from the front. */
export const facing = (frames: Frame[]): number =>
  median(
    frames.map((f) => {
      const body = distance(at(f, 'shoulder', 0), at(f, 'hip', 0)) || 1
      const wide = (n: Name) => Math.abs(at(f, n, 0).x - at(f, n, 1).x)
      return (wide('shoulder') + wide('hip')) / 2 / body
    }),
  )

/** One rep, as places in the list of frames. `turn` is where the joint is most bent. */
export type Rep = { from: number; turn: number; to: number }

/**
 * Finds reps in how bent a joint is over time. A rep is one trip from bent to straight, so it works for lifts that
 * start low, like a deadlift, and ones that start high, like a squat. Small wobbles never cross both lines.
 */
export function findReps(bend: number[], least = 22): Rep[] {
  if (bend.length < 5) return []
  const low = share(bend, 0.03)
  const high = share(bend, 0.97)
  if (high - low < least) return []
  const down = low + (high - low) * 0.35
  const up = low + (high - low) * 0.68
  const out: Rep[] = []
  let bent = -1
  let last = 0
  for (const [i, v] of bend.entries()) {
    if (v <= down && (bent < 0 || v < bend[bent]!)) bent = i
    if (v >= up) {
      if (bent >= 0) {
        // Back to where it was last straight, and on to where it stops getting straighter.
        let from = bent
        while (from > last && bend[from]! < up) from--
        while (from > last && bend[from - 1]! > bend[from]!) from--
        let to = i
        while (to < bend.length - 1 && bend[to + 1]! > bend[to]!) to++
        out.push({ from, turn: bent, to })
        last = to
      }
      bent = -1
    }
  }
  return out
}
