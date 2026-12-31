import { angle, at, distance, lean, median, NOSE, share, type Frame, type Name, type Rep, type Side } from './measure.ts'

/*
 * What good looks like, measured from the side.
 *
 * Squat: thighs at least level with the floor, chest leaning about as much as the shins, whole foot down, hips and
 * shoulders rising together. Myer et al. 2014, "The back squat", https://pmc.ncbi.nlm.nih.gov/articles/PMC4262933
 * The other lifts use the usual coaching standards: full lockout, full bend, no swinging, body in one line.
 *
 * Joint angles from one phone camera are often off by about 10 degrees, and more when something is in the way
 * (https://link.springer.com/article/10.1007/s12283-024-00460-w). So every line has a middle zone that says "close",
 * and nothing is called wrong until it is well past it.
 */
export type Grade = 'good' | 'close' | 'fix'
export type Tip = { id: string; grade: Grade; title: string; text: string }
export type LiftId = 'squat' | 'deadlift' | 'pushup' | 'press' | 'curl' | 'pullup'

/** Everything a check may look at: the frames, the reps, and one steady side of the body. */
export type View = { frames: Frame[]; reps: Rep[]; side: Side; bend: number[] }
export type Lift = {
  id: LiftId
  name: string
  /** Has to be in the picture. */
  needs: Name[]
  /** The joint that says where in the rep someone is. */
  bend: (f: Frame, side: Side) => number
  /** Works from the front too. */
  anyAngle?: boolean
  film: string
  /** What it cannot judge, said before and after. */
  blind: string
  checks: (v: View) => (Tip | null)[]
}

const joint = (a: Name, b: Name, c: Name) => (f: Frame, s: Side) => angle(at(f, a, s), at(f, b, s), at(f, c, s))
const knee = joint('hip', 'knee', 'ankle')
const hip = joint('shoulder', 'hip', 'knee')
const elbow = joint('shoulder', 'elbow', 'wrist')
/** How far the chest leans from straight up. */
const chest = (f: Frame, s: Side) => Math.abs(lean(at(f, 'hip', s), at(f, 'shoulder', s)))

/** The middle rep, not the best or the worst. A few frames around each moment, so one bad frame decides nothing. */
const each = (v: View, where: (r: Rep) => number, read: (f: Frame) => number): number =>
  median(v.reps.map((r) => median(v.frames.slice(Math.max(0, where(r) - 1), where(r) + 2).map(read))))
const spanOf = (v: View, r: Rep) => v.frames.slice(r.from, r.to + 1)
const grade = (value: number, good: number, fix: number): Grade | null =>
  !Number.isFinite(value)
    ? null
    : good < fix
      ? value <= good
        ? 'good'
        : value >= fix
          ? 'fix'
          : 'close'
      : value >= good
        ? 'good'
        : value <= fix
          ? 'fix'
          : 'close'
function tip(id: string, g: Grade | null, say: Record<Grade, [string, string]>): Tip | null {
  return g && { id, grade: g, title: say[g][0], text: say[g][1] }
}

/** Hips shooting up first: how much further the chest tips over in the first part of the way up. */
const tips = (v: View) =>
  median(
    v.reps.map((r) => {
      const early = v.frames.slice(r.turn, r.turn + Math.max(3, Math.ceil((r.to - r.turn) * 0.45)))
      return (
        share(
          early.map((f) => chest(f, v.side)),
          0.9,
        ) - chest(v.frames[r.turn]!, v.side)
      )
    }),
  )
const together = (v: View): Tip | null =>
  tip('together', grade(tips(v), 7, 14), {
    good: ['Hips and chest rise together', 'Nothing shoots up early.'],
    close: ['Hips rise a little early', 'Push the floor away and lift your chest at the same time.'],
    fix: [
      'Your hips shoot up first',
      'Your legs straighten before the weight moves, so your back does the work. Lift your chest as you push. If it keeps happening, take some weight off.',
    ],
  })

const squat: Lift = {
  id: 'squat',
  name: 'Squat',
  needs: ['shoulder', 'hip', 'knee', 'ankle'],
  bend: knee,
  film: 'Straight from the side, phone at hip height, whole body in the picture.',
  blind: 'It cannot see your knees caving in, your lower back rounding, or your grip.',
  checks: (v) => {
    const s = v.side
    // 0 is a level thigh. Above 0, the hip is still higher than the knee.
    const thigh = each(
      v,
      (r) => r.turn,
      (f) => {
        const [h, k] = [at(f, 'hip', s), at(f, 'knee', s)]
        return (Math.atan2(k.y - h.y, Math.abs(k.x - h.x)) * 180) / Math.PI
      },
    )
    const over = each(
      v,
      (r) => r.turn,
      (f) => chest(f, s) - Math.abs(lean(at(f, 'ankle', s), at(f, 'knee', s))),
    )
    const heel = each(
      v,
      (r) => r.turn,
      (f) => at(f, 'toe', s).y - at(f, 'heel', s).y,
    )
    const flat = each(
      v,
      (r) => r.from,
      (f) => at(f, 'toe', s).y - at(f, 'heel', s).y,
    )
    const foot = median(v.frames.map((f) => distance(at(f, 'heel', s), at(f, 'toe', s))))
    const feet = median(v.frames.map((f) => Math.min(at(f, 'heel', s).seen, at(f, 'toe', s).seen)))
    return [
      tip('depth', grade(thigh, 10, 24), {
        good: ['Good depth', 'Your thighs get to level or lower.'],
        close: ['Almost deep enough', 'Sit a little lower, until your hips are level with your knees.'],
        fix: ['Sit lower', 'Your thighs stop well above level. Use less weight and go down until your hips are level with your knees.'],
      }),
      tip('chest', grade(over, 20, 34), {
        good: ['Chest stays up', 'Your back leans about as much as your shins.'],
        close: [
          'Leaning forward a bit',
          'Keep your chest up and let your knees travel forward. With the bar low on your back, some lean is normal.',
        ],
        fix: [
          'Your chest drops',
          'You fold forward at the bottom. Brace before you go down, keep your chest up and let your knees move over your toes.',
        ],
      }),
      together(v),
      feet < 0.5
        ? null
        : tip('heels', grade((heel - flat) / foot, 0.22, 0.42), {
            good: ['Heels stay down', 'Your whole foot keeps pushing.'],
            close: ['Watch your heels', 'They may be coming up. Push through the middle of your foot.'],
            fix: ['Your heels come up', 'Push through the middle of your foot. A small plate or lifting shoes under your heels can help.'],
          }),
    ]
  },
}

const deadlift: Lift = {
  id: 'deadlift',
  name: 'Deadlift',
  needs: ['shoulder', 'hip', 'knee'],
  bend: hip,
  film: 'Straight from the side, phone at hip height, with your whole body and the bar in the picture.',
  blind: 'It cannot see your back rounding, which matters most here. Watch your own video for that, or ask someone.',
  checks: (v) => {
    const s = v.side
    const top = each(
      v,
      (r) => r.to,
      (f) => hip(f, s),
    )
    const seen = median(v.frames.map((f) => Math.min(at(f, 'ankle', s).seen, at(f, 'wrist', s).seen)))
    // How far the hands get from the leg on the way up, against the length of a shin.
    const away = median(
      v.reps.map((r) =>
        share(
          v.frames.slice(r.turn, r.to + 1).map((f) => {
            const [w, k, a] = [at(f, 'wrist', s), at(f, 'knee', s), at(f, 'ankle', s)]
            return Math.abs(w.x - (a.x + k.x) / 2) / (distance(k, a) || 1)
          }),
          0.8,
        ),
      ),
    )
    return [
      tip('lockout', grade(top, 163, 150), {
        good: ['You finish standing tall', 'Hips all the way through at the top.'],
        close: ['Finish a little taller', 'Squeeze your glutes until you stand straight.'],
        fix: ['Stand all the way up', 'You stop before your hips are straight. Squeeze your glutes and finish tall, without leaning back.'],
      }),
      together(v),
      seen < 0.5
        ? null
        : tip('close', grade(away, 0.5, 0.75), {
            good: ['The bar stays close', 'It travels right along your legs.'],
            close: ['Keep the bar closer', 'Drag it up your legs. The further away it is, the harder your back works.'],
            fix: ['The bar drifts away', 'Start with it over the middle of your feet, tighten your lats and drag it up your legs.'],
          }),
    ]
  },
}

const pushup: Lift = {
  id: 'pushup',
  name: 'Push-up',
  needs: ['shoulder', 'elbow', 'wrist', 'hip'],
  bend: elbow,
  film: 'From the side, phone on the floor, head to feet in the picture.',
  blind: 'It cannot see how wide your elbows flare.',
  checks: (v) => {
    const s = v.side
    // How far the hip hangs under a straight line from shoulder to knee, against that line's length.
    const sag = each(
      v,
      (r) => r.turn,
      (f) => {
        const [a, h, b] = [at(f, 'shoulder', s), at(f, 'hip', s), at(f, 'knee', s)]
        const run = (h.x - a.x) / (b.x - a.x || 1e-6)
        return (h.y - (a.y + (b.y - a.y) * run)) / (distance(a, b) || 1)
      },
    )
    return [
      tip(
        'depth',
        grade(
          each(
            v,
            (r) => r.turn,
            (f) => elbow(f, s),
          ),
          98,
          115,
        ),
        {
          good: ['Good depth', 'Your elbows bend to about 90 degrees.'],
          close: ['Go a little lower', 'Bring your chest closer to the floor.'],
          fix: ['Go lower', 'You turn around halfway. Raise your hands on a bench if you need to, and get your chest close to it.'],
        },
      ),
      tip(
        'top',
        grade(
          each(
            v,
            (r) => r.to,
            (f) => elbow(f, s),
          ),
          152,
          138,
        ),
        {
          good: ['Arms finish straight', 'Every rep counts in full.'],
          close: ['Finish the top', 'Straighten your arms a little more.'],
          fix: ['Push all the way up', 'You start the next rep before your arms are straight.'],
        },
      ),
      tip('line', grade(sag, 0.09, 0.15), {
        good: ['Hips do not sag', 'Your body holds together.'],
        close: ['Hips dip a little', 'Squeeze your glutes and your stomach.'],
        fix: ['Your hips sag', 'Squeeze your glutes and pull your ribs down, so you move in one piece.'],
      }),
    ]
  },
}

const press: Lift = {
  id: 'press',
  name: 'Overhead press',
  needs: ['shoulder', 'elbow', 'wrist', 'hip'],
  bend: elbow,
  film: 'Straight from the side, phone at chest height, hands in the picture at the top.',
  blind: 'It cannot see one arm pushing harder than the other.',
  checks: (v) => {
    const s = v.side
    const back = median(
      v.reps.map((r) =>
        share(
          spanOf(v, r).map((f) => chest(f, s)),
          0.9,
        ),
      ),
    )
    return [
      tip(
        'top',
        grade(
          each(
            v,
            (r) => r.to,
            (f) => elbow(f, s),
          ),
          155,
          140,
        ),
        {
          good: ['Full lockout', 'Arms straight at the top.'],
          close: ['Press a little higher', 'Straighten your arms at the top.'],
          fix: ['Finish the press', 'You stop before your arms are straight. Use less weight and lock out over your head.'],
        },
      ),
      tip(
        'bottom',
        grade(
          each(
            v,
            (r) => r.turn,
            (f) => elbow(f, s),
          ),
          92,
          112,
        ),
        {
          good: ['Full range at the bottom', 'You bring it all the way down.'],
          close: ['Lower it a little more', 'Bring it down to about your chin.'],
          fix: ['Bring it lower', 'You turn around too high. Lower it to about your chin each time.'],
        },
      ),
      tip('back', grade(back, 14, 23), {
        good: ['No leaning back', 'Your body stays upright.'],
        close: ['Leaning back a bit', 'Squeeze your glutes and keep your ribs down.'],
        fix: ['You lean back', 'Squeeze your glutes, keep your ribs down, and move your head out of the way instead.'],
      }),
    ]
  },
}

const curl: Lift = {
  id: 'curl',
  name: 'Curl',
  needs: ['shoulder', 'elbow', 'wrist', 'hip'],
  bend: elbow,
  film: 'Straight from the side, phone at chest height, from your knees up.',
  blind: 'It only judges the arm closest to the camera.',
  checks: (v) => {
    const s = v.side
    const swing = median(
      v.reps.map((r) => {
        const all = spanOf(v, r).map((f) => lean(at(f, 'hip', s), at(f, 'shoulder', s)))
        return share(all, 0.95) - share(all, 0.05)
      }),
    )
    return [
      tip('swing', grade(swing, 10, 19), {
        good: ['No swinging', 'Your arms do all the work.'],
        close: ['A little swing', 'Keep your body still and lower it slowly.'],
        fix: ['You swing it up', 'Your back is helping. Use less weight, or stand against a wall.'],
      }),
      tip(
        'bottom',
        grade(
          each(
            v,
            (r) => r.to,
            (f) => elbow(f, s),
          ),
          145,
          128,
        ),
        {
          good: ['Full stretch', 'Arms nearly straight at the bottom.'],
          close: ['Lower it a bit more', 'Let your arms get almost straight.'],
          fix: ['Lower it all the way', 'You start the next rep with bent arms. Go down until they are almost straight.'],
        },
      ),
      tip(
        'top',
        grade(
          each(
            v,
            (r) => r.turn,
            (f) => elbow(f, s),
          ),
          68,
          88,
        ),
        {
          good: ['Full squeeze at the top', 'You curl it all the way.'],
          close: ['Curl a bit higher', 'Bring it up until your forearm nearly touches.'],
          fix: ['Curl it higher', 'You stop about halfway. Use less weight and go all the way up.'],
        },
      ),
    ]
  },
}

const pullup: Lift = {
  id: 'pullup',
  name: 'Pull-up',
  needs: ['shoulder', 'elbow', 'wrist'],
  bend: elbow,
  anyAngle: true,
  film: 'From the front, back or side, with the bar and your whole body in the picture.',
  blind: 'It cannot see your shoulder blades.',
  checks: (v) => {
    const s = v.side
    // Above 0, the nose is under the hands. Measured in upper arms, so distance from the camera does not matter.
    const under = each(
      v,
      (r) => r.turn,
      (f) => (f.joints[NOSE]!.y - at(f, 'wrist', s).y) / (distance(at(f, 'shoulder', s), at(f, 'elbow', s)) || 1),
    )
    return [
      tip('top', grade(under, 0, 0.35), {
        good: ['Chin over the bar', 'You pull all the way up.'],
        close: ['Almost over the bar', 'Pull until your chin clears it.'],
        fix: ['Pull higher', 'Your chin stays under the bar. Use a band, or lower yourself slowly to build up to it.'],
      }),
      tip(
        'bottom',
        grade(
          each(
            v,
            (r) => r.to,
            (f) => elbow(f, s),
          ),
          145,
          125,
        ),
        {
          good: ['Full hang', 'Arms nearly straight at the bottom.'],
          close: ['Hang a little longer', 'Let your arms get almost straight.'],
          fix: ['Go all the way down', 'You start again with bent arms. Hang until they are almost straight.'],
        },
      ),
    ]
  },
}

export const LIFTS: Lift[] = [squat, deadlift, pushup, press, curl, pullup]
export const liftById = (id: string): Lift | undefined => LIFTS.find((l) => l.id === id)

const FOR: Record<LiftId, string[]> = {
  squat: ['back-squat', 'goblet-squat', 'db-front-squat', 'heel-goblet', 'slow-squat'],
  deadlift: ['rdl', 'db-rdl'],
  pushup: ['push-up', 'feet-up-push-up', 'wide-push-up', 'close-push-up'],
  press: ['overhead-press', 'standing-db-press', 'one-arm-press'],
  curl: ['barbell-curl', 'db-curl', 'cable-curl', 'hammer-curl', 'rope-curl', 'one-arm-curl', 'one-arm-hammer', 'bag-curl', 'bag-hammer'],
  pullup: ['pull-up', 'chin-up'],
}
/** The check that fits an exercise, if there is one. */
export const liftFor = (exercise: string): LiftId | null => LIFTS.find((l) => FOR[l.id].includes(exercise))?.id ?? null
