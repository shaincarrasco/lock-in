import { MUSCLE_NAMES, type Muscle } from './exercises.ts'

/**
 * What helps sore muscles, and how sure anyone is:
 * - Massage and light movement ease soreness the most. Stretching did not (99 studies, Dupuy et al. 2018, PMC5932411).
 * - Rolling helped sore thighs in a small trial of 8 people (Pearcey et al. 2015, PMC4299735).
 * - Soreness rarely lasts over five days, and sore muscles should skip hard work (Cleveland Clinic, "Delayed onset muscle soreness").
 * - Dark urine with severe pain or weakness needs care right away (CDC NIOSH, "Signs and symptoms of rhabdomyolysis").
 * The moves and times are ordinary gentle ones we picked. No study tested this exact list.
 */
export type Joint = 'neck' | 'knees' | 'ankles' | 'feet' | 'hands'
export type Spot = Muscle | 'tibialis' | Joint
export type Move = { name: string; how: string; seconds: number }

const JOINTS: Record<Joint, string> = { neck: 'Neck', knees: 'Knees', ankles: 'Ankles', feet: 'Feet', hands: 'Hands and wrists' }
export const SPOT_NAMES: Record<Spot, string> = { ...MUSCLE_NAMES, tibialis: 'Shins', ...JOINTS }
export const isSpot = (s: string): s is Spot => s in SPOT_NAMES
/** Workout soreness lives in muscle. Pain in one of these is more likely something else. */
export const isJoint = (s: Spot): s is Joint => s in JOINTS && s !== 'neck'

const m = (name: string, how: string, seconds = 60): Move => ({ name, how, seconds })

const MOVES: Record<Exclude<Spot, 'knees' | 'ankles' | 'feet' | 'hands'>, [Move, Move]> = {
  chest: [
    m('Rub your chest', 'Slow circles with a ball or your knuckles. Switch sides halfway.'),
    m('Open and close', 'Swing your arms wide, then hug yourself. Easy and slow.'),
  ],
  deltoids: [
    m('Rub your shoulders', 'Knead the front, side and back. Switch sides halfway.'),
    m('Arm circles', 'Small to big. Change direction halfway.'),
  ],
  triceps: [
    m('Squeeze your triceps', 'Work from elbow to armpit with your other hand. Switch halfway.'),
    m('Easy arm bends', 'Bend and straighten your elbows with no weight.'),
  ],
  biceps: [
    m('Squeeze your biceps', 'Work from elbow to shoulder with your thumb. Switch halfway.'),
    m('Easy arm bends', 'Bend and straighten your elbows with no weight.'),
  ],
  forearm: [
    m('Roll your forearms', 'Press along the muscle with your thumb or a bottle. Switch halfway.'),
    m('Wrist circles', 'Loose fists. Change direction halfway.'),
  ],
  trapezius: [
    m('Knead your traps', 'Pinch the muscle between neck and shoulder. Switch halfway.'),
    m('Shoulder rolls', 'Up, back and down, slowly.'),
  ],
  'upper-back': [
    m('Ball on the wall', 'A ball between your back and a wall. Roll beside the spine, not on it.'),
    m('Cat and cow', 'On hands and knees, round your back, then let it sink.'),
  ],
  'lower-back': [
    m('Knees side to side', 'On your back, knees bent, let them fall gently left and right.'),
    m('Cat and cow', 'On hands and knees, round your back, then let it sink.'),
  ],
  abs: [
    m('Belly breathing', 'On your back, breathe in until your belly rises, then all the way out.'),
    m('Pelvic tilts', 'On your back, press your lower back down, then let go.'),
  ],
  obliques: [
    m('Knees side to side', 'On your back, knees bent, let them fall gently left and right.'),
    m('Standing twists', 'Arms loose, turn from side to side.'),
  ],
  quadriceps: [
    m('Roll your thighs', 'Use a roller, a bottle or the heel of your hand. Switch halfway.', 90),
    m('Leg swings', 'Hold a wall, swing front to back. Switch halfway.'),
  ],
  hamstring: [
    m('Roll your hamstrings', 'Sit on a roller or ball, hip to knee. Switch halfway.', 90),
    m('Leg swings', 'Hold a wall, swing front to back. Switch halfway.'),
  ],
  gluteal: [
    m('Sit on a ball', 'Lean into the sore side and roll slowly. Switch halfway.', 90),
    m('Easy bridges', 'On your back, lift your hips and lower them. No squeezing hard.'),
  ],
  calves: [
    m('Rub your calves', 'Work from ankle to knee with both thumbs. Switch halfway.', 90),
    m('Ankle pumps', 'Point your toes, then pull them back.'),
  ],
  adductors: [
    m('Rub your inner thighs', 'Heel of your hand, long slow strokes. Switch halfway.'),
    m('Side to side', 'Feet wide, shift your weight gently left and right.'),
  ],
  tibialis: [
    m('Rub your shins', 'Along the muscle beside the bone, not on it. Switch halfway.'),
    m('Ankle circles', 'One foot at a time. Switch halfway.'),
  ],
  neck: [
    m('Rub your neck', 'Fingertips on both sides, small circles. Stay off the front.'),
    m('Look left, look right', 'Turn slowly, only as far as it feels easy.'),
  ],
}

const WALK = m('Walk', 'Around the room or outside. Just get warm.', 120)

/** Warm up once, then rub and move each spot. A move two spots share is done once. */
export function routineFor(spots: Spot[]): Move[] {
  const parts = spots.flatMap((s) => (s in MOVES ? MOVES[s as keyof typeof MOVES] : []))
  if (!parts.length) return []
  const seen = new Set<string>()
  return [WALK, ...parts].filter((x) => !seen.has(x.name) && seen.add(x.name))
}
export const routineMinutes = (moves: Move[]): number => Math.max(1, Math.round(moves.reduce((t, x) => t + x.seconds, 0) / 60))
