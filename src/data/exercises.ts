import type { Equipment } from './gyms.ts'
import { homeExercises } from './home-exercises.ts'

export type Muscle =
  | 'chest'
  | 'deltoids'
  | 'triceps'
  | 'biceps'
  | 'forearm'
  | 'trapezius'
  | 'upper-back'
  | 'lower-back'
  | 'abs'
  | 'obliques'
  | 'quadriceps'
  | 'hamstring'
  | 'gluteal'
  | 'calves'
  | 'adductors'

export const MUSCLE_NAMES: Record<Muscle, string> = {
  chest: 'Chest',
  deltoids: 'Shoulders',
  triceps: 'Triceps',
  biceps: 'Biceps',
  forearm: 'Forearms',
  trapezius: 'Traps',
  'upper-back': 'Back',
  'lower-back': 'Lower back',
  abs: 'Abs',
  obliques: 'Obliques',
  quadriceps: 'Quads',
  hamstring: 'Hamstrings',
  gluteal: 'Glutes',
  calves: 'Calves',
  adductors: 'Inner thighs',
}

/** A slot is a movement. Every exercise in a slot trains the same muscles, so they can replace each other. */
export type Slot =
  | 'flat-press'
  | 'incline-press'
  | 'overhead-press'
  | 'fly'
  | 'lateral-raise'
  | 'pushdown'
  | 'overhead-triceps'
  | 'vertical-pull'
  | 'row'
  | 'pullover'
  | 'rear-delt'
  | 'curl'
  | 'hammer-curl'
  | 'squat'
  | 'leg-press'
  | 'hinge'
  | 'glutes'
  | 'single-leg'
  | 'leg-extension'
  | 'leg-curl'
  | 'calves'
  | 'core'
  /** Added by hand. Not part of any plan. */
  | 'own'

export type Exercise = {
  id: string
  name: string
  slot: Slot
  needs: Equipment[]
  main: Muscle[]
  also: Muscle[]
  /** Smallest weight jump in lb. */
  step: number
  /** Light first-time guess in lb. People set their own on day one. */
  start: number
  load: 'total' | 'each hand' | 'added'
  /** Machine stacks differ between gyms, so their history stays with the gym. */
  perGym: boolean
  cue: string
  /** Used instead of the slot's range when the move is too easy or too hard for it. */
  reps?: [number, number]
}

type Opts = Partial<Pick<Exercise, 'step' | 'load' | 'perGym' | 'reps'>>
const ex = (
  id: string,
  name: string,
  slot: Slot,
  needs: Equipment[],
  main: Muscle[],
  also: Muscle[],
  start: number,
  cue: string,
  o: Opts = {},
): Exercise => {
  const dumbbell = needs.includes('dumbbells') || needs.includes('dumbbell')
  const free = dumbbell || needs.some((n) => n === 'barbell' || n === 'kettlebells')
  const bodyweight = !free && needs.every((n) => n === 'pullupBar' || n === 'dipBars' || n === 'trx')
  return {
    id,
    name,
    slot,
    needs,
    main,
    also,
    start,
    cue,
    step: 5,
    load: bodyweight ? 'added' : dumbbell ? 'each hand' : 'total',
    perGym: !free && !bodyweight,
    ...o,
  }
}

export type MakeExercise = typeof ex

/** Within a slot, best option first. */
export const EXERCISES: Exercise[] = [
  ex(
    'bench-press',
    'Barbell bench press',
    'flat-press',
    ['barbell', 'rack', 'bench'],
    ['chest'],
    ['triceps', 'deltoids'],
    95,
    'Shoulder blades pinned back, bar to the lower chest.',
  ),
  ex(
    'db-bench',
    'Dumbbell bench press',
    'flat-press',
    ['dumbbells', 'bench'],
    ['chest'],
    ['triceps', 'deltoids'],
    35,
    'Lower until your upper arms pass the bench.',
  ),
  ex(
    'chest-press',
    'Machine chest press',
    'flat-press',
    ['chestPress'],
    ['chest'],
    ['triceps', 'deltoids'],
    70,
    'Handles level with mid chest, elbows slightly tucked.',
    { step: 10 },
  ),
  ex(
    'cable-press',
    'Standing cable press',
    'flat-press',
    ['cables'],
    ['chest'],
    ['triceps', 'deltoids', 'abs'],
    30,
    'Split stance, press forward and slightly in.',
  ),
  ex(
    'floor-press',
    'Dumbbell floor press',
    'flat-press',
    ['dumbbells'],
    ['chest'],
    ['triceps', 'deltoids'],
    35,
    'Pause with elbows on the floor, then press.',
  ),

  ex(
    'incline-db',
    'Incline dumbbell press',
    'incline-press',
    ['dumbbells', 'bench'],
    ['chest', 'deltoids'],
    ['triceps'],
    30,
    'Bench at about 30 degrees.',
  ),
  ex(
    'incline-barbell',
    'Incline barbell press',
    'incline-press',
    ['barbell', 'rack', 'bench'],
    ['chest', 'deltoids'],
    ['triceps'],
    75,
    'Bar to the upper chest, wrists over elbows.',
  ),
  ex(
    'low-cable-press',
    'Low-to-high cable press',
    'incline-press',
    ['cables'],
    ['chest', 'deltoids'],
    ['triceps'],
    25,
    'Pulleys low, press up to eye height.',
  ),
  ex(
    'feet-up-push-up',
    'Feet-raised push-up',
    'incline-press',
    [],
    ['chest', 'deltoids'],
    ['triceps', 'abs'],
    0,
    'Feet on a step or box, hips level.',
  ),

  ex(
    'overhead-press',
    'Barbell overhead press',
    'overhead-press',
    ['barbell', 'rack'],
    ['deltoids'],
    ['triceps', 'trapezius'],
    65,
    'Squeeze your glutes, bar close to your face.',
  ),
  ex(
    'db-shoulder-press',
    'Seated dumbbell press',
    'overhead-press',
    ['dumbbells', 'bench'],
    ['deltoids'],
    ['triceps', 'trapezius'],
    25,
    'Lower to ear height, press up and slightly in.',
  ),
  ex(
    'machine-shoulder-press',
    'Machine shoulder press',
    'overhead-press',
    ['shoulderPress'],
    ['deltoids'],
    ['triceps'],
    50,
    'Seat set so handles start at your shoulders.',
    { step: 10 },
  ),
  ex(
    'standing-db-press',
    'Standing dumbbell press',
    'overhead-press',
    ['dumbbells'],
    ['deltoids'],
    ['triceps', 'abs'],
    25,
    'Ribs down, no leaning back.',
  ),

  ex('cable-fly', 'Cable fly', 'fly', ['cables'], ['chest'], ['deltoids'], 15, 'Soft elbows, hug a big barrel.'),
  ex('pec-deck', 'Pec deck', 'fly', ['pecDeck'], ['chest'], ['deltoids'], 70, 'Squeeze for a second when your hands meet.', { step: 10 }),
  ex('db-fly', 'Dumbbell fly', 'fly', ['dumbbells', 'bench'], ['chest'], ['deltoids'], 15, 'Stop when you feel a stretch, not pain.'),
  ex('floor-fly', 'Dumbbell floor fly', 'fly', ['dumbbells'], ['chest'], ['deltoids'], 15, 'Elbows touch down softly, then squeeze up.'),

  ex(
    'db-lateral',
    'Dumbbell lateral raise',
    'lateral-raise',
    ['dumbbells'],
    ['deltoids'],
    ['trapezius'],
    10,
    'Lead with your elbows, stop at shoulder height.',
  ),
  ex(
    'cable-lateral',
    'Cable lateral raise',
    'lateral-raise',
    ['cables'],
    ['deltoids'],
    ['trapezius'],
    10,
    'Cable behind you, one arm at a time.',
  ),

  ex('pushdown', 'Rope pushdown', 'pushdown', ['cables'], ['triceps'], ['forearm'], 30, 'Elbows stay at your sides, spread the rope.'),
  ex(
    'cable-overhead-ext',
    'Overhead cable extension',
    'overhead-triceps',
    ['cables'],
    ['triceps'],
    [],
    25,
    'Elbows by your ears, full stretch behind.',
  ),
  ex(
    'db-overhead-ext',
    'Overhead dumbbell extension',
    'overhead-triceps',
    ['dumbbell'],
    ['triceps'],
    [],
    25,
    'One dumbbell in both hands, lower behind your head.',
    { load: 'total' },
  ),

  ex(
    'lat-pulldown',
    'Lat pulldown',
    'vertical-pull',
    ['pulldown'],
    ['upper-back'],
    ['biceps', 'forearm'],
    90,
    'Pull your elbows to your back pockets.',
    { step: 10 },
  ),
  ex(
    'pull-up',
    'Pull-up',
    'vertical-pull',
    ['pullupBar'],
    ['upper-back'],
    ['biceps', 'forearm', 'abs'],
    0,
    'Start from a dead hang, chin over the bar.',
  ),
  ex(
    'kneeling-pulldown',
    'Kneeling cable pulldown',
    'vertical-pull',
    ['cables'],
    ['upper-back'],
    ['biceps'],
    40,
    'One arm at a time, reach tall at the top.',
  ),
  ex(
    'db-row-high',
    'Dumbbell row to hip',
    'vertical-pull',
    ['dumbbell'],
    ['upper-back'],
    ['biceps', 'forearm'],
    35,
    'Pull in an arc toward your hip.',
  ),

  ex(
    'barbell-row',
    'Barbell row',
    'row',
    ['barbell'],
    ['upper-back', 'trapezius'],
    ['biceps', 'lower-back'],
    95,
    'Hinge to about 45 degrees, bar to your belly.',
  ),
  ex(
    'supported-row',
    'Chest-supported row',
    'row',
    ['dumbbells', 'bench'],
    ['upper-back', 'trapezius'],
    ['biceps', 'deltoids'],
    30,
    'Chest on an incline bench, squeeze at the top.',
  ),
  ex(
    'seated-row',
    'Seated row',
    'row',
    ['seatedRow'],
    ['upper-back', 'trapezius'],
    ['biceps', 'forearm'],
    80,
    'Tall chest, pull to your belly button.',
    { step: 10 },
  ),
  ex(
    'one-arm-row',
    'One-arm dumbbell row',
    'row',
    ['dumbbell'],
    ['upper-back', 'trapezius'],
    ['biceps', 'forearm'],
    40,
    'Flat back, drive your elbow past your ribs.',
  ),
  ex('trx-row', 'TRX row', 'row', ['trx'], ['upper-back', 'trapezius'], ['biceps', 'abs'], 0, 'Walk your feet forward to make it harder.'),

  ex(
    'straight-arm-pulldown',
    'Straight-arm pulldown',
    'pullover',
    ['cables'],
    ['upper-back'],
    ['triceps', 'abs'],
    30,
    'Arms almost straight, sweep down to your thighs.',
  ),
  ex(
    'db-pullover',
    'Dumbbell pullover',
    'pullover',
    ['dumbbell'],
    ['upper-back'],
    ['chest', 'triceps'],
    30,
    'One dumbbell, reach back until your lats stretch.',
    { load: 'total' },
  ),

  ex(
    'face-pull',
    'Face pull',
    'rear-delt',
    ['cables'],
    ['deltoids', 'trapezius'],
    ['upper-back'],
    30,
    'Rope to your forehead, thumbs behind you.',
  ),
  ex(
    'reverse-pec-deck',
    'Reverse pec deck',
    'rear-delt',
    ['pecDeck'],
    ['deltoids', 'trapezius'],
    ['upper-back'],
    50,
    'Lead with your elbows, no shrugging.',
    { step: 10 },
  ),
  ex(
    'db-rear-fly',
    'Bent-over rear fly',
    'rear-delt',
    ['dumbbells'],
    ['deltoids', 'trapezius'],
    ['upper-back'],
    10,
    'Hinge flat, sweep your arms wide.',
  ),

  ex(
    'incline-curl',
    'Incline dumbbell curl',
    'curl',
    ['dumbbells', 'bench'],
    ['biceps'],
    ['forearm'],
    15,
    'Arms hang behind you, elbows still.',
  ),
  ex('barbell-curl', 'Barbell curl', 'curl', ['barbell'], ['biceps'], ['forearm'], 45, 'Elbows at your sides, no swinging.'),
  ex('cable-curl', 'Cable curl', 'curl', ['cables'], ['biceps'], ['forearm'], 30, 'Keep tension at the bottom.'),
  ex('db-curl', 'Dumbbell curl', 'curl', ['dumbbells'], ['biceps'], ['forearm'], 20, 'Turn your palms up as you lift.'),
  ex('hammer-curl', 'Hammer curl', 'hammer-curl', ['dumbbells'], ['biceps', 'forearm'], [], 20, 'Palms face each other the whole way.'),
  ex('rope-curl', 'Rope hammer curl', 'hammer-curl', ['cables'], ['biceps', 'forearm'], [], 30, 'Pull the rope apart at the top.'),

  ex(
    'back-squat',
    'Barbell back squat',
    'squat',
    ['barbell', 'rack'],
    ['quadriceps', 'gluteal'],
    ['adductors', 'hamstring', 'lower-back'],
    115,
    'Brace, sit between your hips, hips below knees.',
  ),
  ex(
    'hack-squat',
    'Hack squat',
    'squat',
    ['hackSquat'],
    ['quadriceps', 'gluteal'],
    ['adductors'],
    90,
    'Feet mid-platform, back flat on the pad.',
    { step: 10 },
  ),
  ex(
    'leg-press-squat',
    'Leg press, feet low',
    'squat',
    ['legPress'],
    ['quadriceps', 'gluteal'],
    ['adductors'],
    160,
    'Feet low on the plate to load your quads.',
    { step: 10 },
  ),
  ex(
    'goblet-squat',
    'Goblet squat',
    'squat',
    ['dumbbell'],
    ['quadriceps', 'gluteal'],
    ['adductors', 'abs'],
    45,
    'Hold one dumbbell at your chest, elbows inside knees.',
    { load: 'total' },
  ),

  ex(
    'leg-press',
    'Leg press',
    'leg-press',
    ['legPress'],
    ['quadriceps', 'gluteal'],
    ['hamstring', 'adductors'],
    180,
    'Hips stay on the seat, do not lock your knees.',
    { step: 10 },
  ),
  ex(
    'hack-squat-high',
    'Hack squat, feet high',
    'leg-press',
    ['hackSquat'],
    ['quadriceps', 'gluteal'],
    ['hamstring'],
    90,
    'Feet high for more glutes.',
    { step: 10 },
  ),
  ex(
    'db-front-squat',
    'Dumbbell front squat',
    'leg-press',
    ['dumbbells'],
    ['quadriceps', 'gluteal'],
    ['abs'],
    25,
    'Dumbbells on your shoulders, stay upright.',
  ),

  ex(
    'rdl',
    'Romanian deadlift',
    'hinge',
    ['barbell'],
    ['hamstring', 'gluteal'],
    ['lower-back', 'forearm'],
    115,
    'Push your hips back, bar slides down your legs.',
  ),
  ex(
    'db-rdl',
    'Dumbbell Romanian deadlift',
    'hinge',
    ['dumbbells'],
    ['hamstring', 'gluteal'],
    ['lower-back', 'forearm'],
    40,
    'Soft knees, stop when your back wants to round.',
  ),

  ex(
    'hip-thrust',
    'Barbell hip thrust',
    'glutes',
    ['barbell', 'bench'],
    ['gluteal'],
    ['hamstring'],
    115,
    'Chin tucked, hold the top for a second.',
  ),
  ex(
    'pull-through',
    'Cable pull-through',
    'glutes',
    ['cables'],
    ['gluteal'],
    ['hamstring', 'lower-back'],
    40,
    'Hinge back, then snap your hips forward.',
  ),
  ex(
    'db-bridge',
    'Dumbbell glute bridge',
    'glutes',
    ['dumbbell'],
    ['gluteal'],
    ['hamstring'],
    50,
    'Dumbbell on your hips, squeeze at the top.',
    { load: 'total' },
  ),

  ex(
    'split-squat',
    'Bulgarian split squat',
    'single-leg',
    ['dumbbells', 'bench'],
    ['quadriceps', 'gluteal'],
    ['adductors', 'hamstring'],
    20,
    'Back foot on the bench. Count reps on each leg.',
  ),
  ex(
    'walking-lunge',
    'Walking lunge',
    'single-leg',
    ['dumbbells'],
    ['quadriceps', 'gluteal'],
    ['adductors', 'hamstring'],
    20,
    'Long steps. Count reps on each leg.',
  ),

  ex('leg-extension', 'Leg extension', 'leg-extension', ['legExt'], ['quadriceps'], [], 70, 'Pause at the top, lower slowly.', {
    step: 10,
  }),
  ex(
    'heel-goblet',
    'Heel-raised goblet squat',
    'leg-extension',
    ['dumbbell'],
    ['quadriceps'],
    ['gluteal'],
    30,
    'Heels on a thick book or small plates, knees travel forward.',
    { load: 'total' },
  ),

  ex('leg-curl', 'Leg curl', 'leg-curl', ['legCurl'], ['hamstring'], ['calves'], 60, 'Hips down, curl all the way in.', { step: 10 }),
  ex(
    'trx-leg-curl',
    'TRX leg curl',
    'leg-curl',
    ['trx'],
    ['hamstring'],
    ['gluteal', 'calves'],
    0,
    'Hips high while you pull your heels in.',
  ),
  ex(
    'db-leg-curl',
    'Lying dumbbell leg curl',
    'leg-curl',
    ['dumbbell'],
    ['hamstring'],
    ['calves'],
    15,
    'Face down, dumbbell between your feet.',
    { load: 'total' },
  ),

  ex('calf-raise', 'Machine calf raise', 'calves', ['calfRaise'], ['calves'], [], 90, 'Full stretch at the bottom, pause at the top.', {
    step: 10,
  }),
  ex(
    'leg-press-calf',
    'Calf press on leg press',
    'calves',
    ['legPress'],
    ['calves'],
    [],
    120,
    'Balls of your feet on the edge of the plate.',
    { step: 10 },
  ),
  ex(
    'db-calf-raise',
    'Single-leg calf raise',
    'calves',
    ['dumbbell'],
    ['calves'],
    [],
    20,
    'Stand on a step, one dumbbell. Count each leg.',
    { load: 'total' },
  ),

  ex('cable-crunch', 'Cable crunch', 'core', ['cables'], ['abs'], ['obliques'], 50, 'Curl your ribs to your hips, not your arms.'),
  ex(
    'knee-raise',
    'Hanging knee raise',
    'core',
    ['pullupBar'],
    ['abs'],
    ['obliques', 'forearm'],
    0,
    'Tuck your hips up at the top, no swinging.',
  ),
  ex('dead-bug', 'Dead bug', 'core', [], ['abs'], ['obliques'], 0, 'Lower back stays glued down. Count each side.'),
  ...homeExercises(ex),
]

const byId = new Map(EXERCISES.map((e) => [e.id, e]))
/** Exercises people added themselves. The store fills this in whenever they change. */
let own = new Map<string, Exercise>()
export function setOwnMoves(list: { id: string; name: string; main: string; load: Exercise['load'] }[]): void {
  own = new Map(
    list.map((m) => [
      m.id,
      {
        id: m.id,
        name: m.name,
        slot: 'own',
        needs: [],
        main: m.main in MUSCLE_NAMES ? [m.main as Muscle] : [],
        also: [],
        step: 5,
        start: m.load === 'added' ? 0 : 20,
        load: m.load,
        perGym: false,
        cue: 'Your own exercise.',
      },
    ]),
  )
}
export const exerciseById = (id: string): Exercise => {
  const e = byId.get(id) ?? own.get(id)
  if (!e) throw new Error(`Unknown exercise: ${id}`)
  return e
}
export const isExercise = (id: string): boolean => byId.has(id) || own.has(id)
