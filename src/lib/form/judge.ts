import type { Lift, Tip } from './lifts.ts'
import { bestSide, facing, findReps, median, smooth, type Frame, type Side } from './measure.ts'

export type Report = {
  side: Side
  reps: { from: number; turn: number; to: number; seconds: number }[]
  /** Worst first. */
  tips: Tip[]
  /** What stopped it from judging more. */
  note: string | null
}
/** How turned someone may be. From real clips: about 0.1 side on, 0.45 half turned. */
const ANGLED = 0.36
const FRONT = 0.58
const RANK = { fix: 0, close: 1, good: 2 }

/** Turns joints over time into reps and tips. Says so when the video does not show enough, instead of guessing. */
export function judge(frames: Frame[], lift: Lift): Report {
  const empty = (note: string): Report => ({ side: 0, reps: [], tips: [], note })
  if (frames.length < 10) return empty('Nobody could be found in this video. Film your whole body, with some light on you.')
  const { side, seen } = bestSide(frames, lift.needs)
  if (seen < 0.5) return empty(`Part of you is hidden or out of the picture. ${lift.film}`)
  const bend = smooth(frames.map((f) => lift.bend(f, side)))
  const found = findReps(bend)
  if (!found.length)
    return empty(
      `No full rep of a ${lift.name.toLowerCase()} was found. Check that you picked the right lift, and film from start to finish.`,
    )
  const reps = found.map((r) => ({
    from: frames[r.from]!.t,
    turn: frames[r.turn]!.t,
    to: frames[r.to]!.t,
    seconds: Math.round((frames[r.to]!.t - frames[r.turn]!.t) * 10) / 10,
  }))
  const turned = lift.anyAngle ? 0 : facing(frames)
  if (turned > FRONT) return { side, reps, tips: [], note: `You are facing the camera, so angles cannot be trusted. ${lift.film}` }
  let tips = lift.checks({ frames, reps: found, side, bend }).filter((t) => t !== null)
  const fade = tired(found.map((r) => bend[r.turn]!))
  if (fade) tips.push(fade)
  // Half turned: worth saying, never worth calling wrong.
  const rough = turned > ANGLED
  if (rough) tips = tips.map((t) => (t.grade === 'fix' ? { ...t, grade: 'close' } : t))
  tips.sort((x, y) => RANK[x.grade] - RANK[y.grade])
  return {
    side,
    reps,
    tips,
    note: rough ? 'You are turned a bit toward the camera, so take these as rough. Straight from the side is best.' : null,
  }
}

/** The last reps bending much less than the first ones. */
function tired(depth: number[]): Tip | null {
  if (depth.length < 4) return null
  const drop = median(depth.slice(-2)) - median(depth.slice(0, 2))
  return drop > 15
    ? {
        id: 'fade',
        grade: 'close',
        title: 'Your last reps got shorter',
        text: 'Stop a rep earlier or take a little weight off, so every rep is a full one.',
      }
    : null
}

/** The lines to draw over the video. */
export const BONES = [
  ['ear', 'shoulder'],
  ['shoulder', 'elbow'],
  ['elbow', 'wrist'],
  ['shoulder', 'hip'],
  ['hip', 'knee'],
  ['knee', 'ankle'],
  ['heel', 'toe'],
  ['ankle', 'heel'],
] as const
export const frameAt = (frames: Frame[], t: number): Frame | undefined => {
  const i = frames.findIndex((f) => f.t >= t)
  return i < 0 ? frames.at(-1) : frames[i]
}
