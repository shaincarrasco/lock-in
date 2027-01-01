import { z } from 'zod'

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
/** Long text is cut, never refused: one long label must not make a whole save unreadable. */
const text = (max = 200, min = 0) =>
  z
    .string()
    .min(min)
    .transform((s) => s.slice(0, max))
const id = text(80, 1)
const amount = z.number().finite().min(0).max(1_000_000)
const focus = z.enum(['push', 'pull', 'legs'])

export const SetSchema = z.object({ weight: amount, reps: z.number().int().min(0).max(999), at: z.number() })
export const EntrySchema = z.object({
  exercise: id,
  slot: text(40),
  sets: z.number().int().min(1).max(20),
  lo: z.number().int().min(1).max(100),
  hi: z.number().int().min(1).max(100),
  rest: z.number().int().min(0).max(900),
  weight: amount,
  target: z.number().int().min(1).max(100),
  done: z.array(SetSchema),
})
export const SessionSchema = z.object({
  id,
  date: day,
  gym: id,
  focus,
  variant: z.enum(['A', 'B']),
  startedAt: z.number(),
  endedAt: z.number().nullable(),
  entries: z.array(EntrySchema),
})
export const FoodEntrySchema = z.object({
  id,
  date: day,
  at: z.number(),
  name: text(200, 1),
  portion: text(80),
  amounts: z.array(z.number().finite().min(0).nullable()),
  source: z.enum(['usda', 'photo', 'custom', 'supplement']),
  ref: text(80).optional(),
  grams: amount.optional(),
  group: text(80).optional(),
})
export const SavedFoodSchema = z.object({
  id,
  name: text(200, 1),
  portion: text(80),
  amounts: z.array(z.number().finite().min(0).nullable()),
  supplement: z.boolean(),
})
export const EventSchema = z.object({
  id,
  series: text(80).optional(),
  type: z.enum(['class', 'workout', 'event']),
  title: text(200, 1),
  date: day,
  start: time.nullable(),
  end: time.nullable(),
  location: text(300),
  focus: focus.optional(),
  gym: text(80).optional(),
  optional: z.boolean().optional(),
  tentative: z.boolean().optional(),
})
export const DayLogSchema = z.object({
  /** Took the day off from training. */
  off: z.boolean().optional(),
  /** Push-ups done to open Instagram and TikTok, and until when that lasts. */
  pushups: z.object({ count: z.number().int().min(0).max(100_000), until: z.number() }).optional(),
  water: amount.optional(),
  sleep: z.number().min(0).max(24).optional(),
  weight: amount.optional(),
  mood: z.number().int().min(1).max(5).optional(),
  energy: z.number().int().min(1).max(5).optional(),
  habits: z.array(id).optional(),
  /** Sore body parts. An empty list means someone checked and nothing hurts. */
  sore: z.array(text(20)).optional(),
  recovered: z.boolean().optional(),
  notes: z.array(z.object({ id, at: z.number(), text: text(500), minutes: amount.optional() })).optional(),
})

/** Reminders that repeat until the thing is logged. `off` lists the ones turned off. */
export const NagSchema = z.object({
  on: z.boolean(),
  every: z.number().int().min(5).max(120),
  from: time,
  to: time,
  off: z.array(text(20)),
})

/** Who this is. null is a question nobody answered yet, never a guess. Weight is not here: it lives in the day it was measured. */
export const ProfileSchema = z.object({
  name: text(40),
  born: z.number().int().min(1900).max(2100).nullable(),
  /** Inches. */
  height: z.number().min(36).max(96).nullable(),
  activity: z.enum(['sitting', 'light', 'active', 'very']).nullable(),
  goal: z.enum(['lose', 'keep', 'gain']).nullable(),
})

/** Exercises someone added by hand. A removed one is only marked, so old workouts still know its name. */
export const OwnMoveSchema = z.object({
  id,
  name: text(60, 1),
  main: text(20, 1),
  load: z.enum(['total', 'each hand', 'added']),
  gone: z.boolean().optional(),
})
/** Gyms someone added. A removed one is only marked, so old workouts still know its name. */
export const OwnGymSchema = z.object({
  id,
  name: text(40, 1),
  from: z.enum(['full', 'dumbbells', 'nothing']),
  gone: z.boolean().optional(),
})
/** What pushes someone: how it talks to them, and why they are doing this, in their own words. */
export const DriveSchema = z.object({ tone: z.enum(['kind', 'straight', 'hard', 'off']), why: text(160) })
export const LookSchema = z.object({
  color: z.enum(['blue', 'green', 'clay', 'plum', 'stone']),
  text: z.enum(['normal', 'large', 'larger']),
  /** Everything is saved in pounds, ounces and inches. This only changes what is shown and typed. */
  units: z.enum(['us', 'metric']),
  still: z.boolean(),
})
export const TrainSchema = z.object({
  /** keys: type the reps. tap: one big button. list: the whole workout as a checklist. */
  how: z.enum(['keys', 'tap', 'list']),
  length: z.enum(['short', 'normal', 'long']),
  rest: z.enum(['off', 'short', 'normal', 'long']),
  sound: z.boolean(),
  /** Go to the next exercise by itself after the last set. */
  next: z.boolean(),
})

export const StateSchema = z.object({
  version: z.literal(1),
  /** True once the walk-through was finished or skipped. */
  welcomed: z.boolean(),
  profile: ProfileSchema.nullable(),
  gym: id,
  body: z.enum(['male', 'female']),
  theme: z.enum(['system', 'light', 'dark']),
  /** Simple shows one thing at a time. Full shows everything on one scroll. */
  mode: z.enum(['simple', 'full']),
  goals: z.object({ kcal: amount, protein: amount, carbs: amount, fat: amount, water: amount, sleep: amount }),
  checks: z.record(z.string(), z.record(z.string(), z.boolean())),
  /** Monday to Sunday. null is a rest day. Used only on days with no workout on the calendar. */
  week: z.array(focus.nullable()).length(7),
  sessions: z.array(SessionSchema),
  active: SessionSchema.nullable(),
  restUntil: z.number().nullable(),
  foods: z.array(FoodEntrySchema),
  saved: z.array(SavedFoodSchema),
  days: z.record(day, DayLogSchema),
  habits: z.array(z.object({ id, name: text(60, 1) })),
  courses: z.array(z.object({ id, name: text(120, 1), goal: z.number().min(0).max(80) })),
  studied: z.array(z.object({ id, course: id, date: day, minutes: amount })),
  timer: z.object({ course: id, startedAt: z.number() }).nullable(),
  tasks: z.array(z.object({ id, title: text(200, 1), course: text(80).nullable(), due: day.nullable(), done: z.boolean() })),
  events: z.array(EventSchema),
  nag: NagSchema,
  look: LookSchema,
  train: TrainSchema,
  /** The parts of Today: their order, and which ones are off. */
  parts: z.object({
    order: z.array(text(20)),
    off: z.array(text(20)),
    /** When it last offered to hide unused ones. */ asked: day.optional(),
  }),
  /** Sections left out of the app bar. */
  tabsOff: z.array(text(20)),
  moves: z.array(OwnMoveSchema),
  gyms: z.array(OwnGymSchema),
  drive: DriveSchema,
  /** Set while Instagram and TikTok wait for the workout. `key` is the private part of the link the iPhone asks. */
  gate: z.object({ key: text(80, 20) }).nullable(),
  backedUpAt: z.number().nullable(),
})
export type State = z.infer<typeof StateSchema>
export type Profile = z.infer<typeof ProfileSchema>
export type Look = z.infer<typeof LookSchema>
export type Train = z.infer<typeof TrainSchema>
export type OwnMove = z.infer<typeof OwnMoveSchema>
export type Session = z.infer<typeof SessionSchema>
export type Entry = z.infer<typeof EntrySchema>
export type LoggedSet = z.infer<typeof SetSchema>
export type FoodEntry = z.infer<typeof FoodEntrySchema>
export type SavedFood = z.infer<typeof SavedFoodSchema>
export type CalendarEvent = z.infer<typeof EventSchema>
export type DayLog = z.infer<typeof DayLogSchema>

export const emptyState = (): State => ({
  version: 1,
  welcomed: false,
  profile: null,
  gym: 'full-gym',
  body: 'male',
  theme: 'dark',
  mode: 'simple',
  goals: { kcal: 2400, protein: 160, carbs: 260, fat: 75, water: 100, sleep: 8 },
  checks: {},
  week: ['push', null, 'pull', null, 'legs', null, null],
  sessions: [],
  active: null,
  restUntil: null,
  foods: [],
  saved: [],
  days: {},
  habits: [
    { id: 'read', name: 'Read' },
    { id: 'stretch', name: 'Stretch' },
    { id: 'outside', name: 'Get outside' },
  ],
  courses: [],
  studied: [],
  timer: null,
  tasks: [],
  events: [],
  nag: { on: false, every: 10, from: '08:00', to: '22:30', off: [] },
  look: { color: 'blue', text: 'normal', units: 'us', still: false },
  train: { how: 'keys', length: 'normal', rest: 'normal', sound: true, next: true },
  parts: { order: [], off: [] },
  tabsOff: [],
  moves: [],
  gyms: [],
  drive: { tone: 'straight', why: '' },
  gate: null,
  backedUpAt: null,
})

/** Reads a save. If part of it is damaged, keeps everything that is not. */
export function readState(raw: unknown): { state: State; damaged: boolean } {
  const base = emptyState()
  if (typeof raw !== 'object' || raw === null) return { state: base, damaged: true }
  const all = StateSchema.safeParse({ ...base, ...raw })
  if (all.success) return { state: all.data, damaged: false }
  const saved = raw as Record<string, unknown>
  const out: Record<string, unknown> = { ...base }
  for (const [key, field] of Object.entries(StateSchema.shape)) {
    const value = saved[key]
    if (value === undefined) continue
    const whole = field.safeParse(value)
    if (whole.success) out[key] = whole.data
    else if (Array.isArray(value) && key !== 'week')
      out[key] = value.flatMap((x) => {
        const one = field.safeParse([x])
        return one.success ? (one.data as unknown[]) : []
      })
    else if (key === 'days' && typeof value === 'object' && value !== null)
      out[key] = Object.assign({}, ...Object.entries(value).map(([d, x]) => field.safeParse({ [d]: x }).data ?? {}))
  }
  return { state: out as State, damaged: true }
}
