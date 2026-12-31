import { z } from 'zod'

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const text = (max = 200) => z.string().max(max)
const id = text(80).min(1)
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
  done: z.array(SetSchema).max(40),
})
export const SessionSchema = z.object({
  id,
  date: day,
  gym: id,
  focus,
  variant: z.enum(['A', 'B']),
  startedAt: z.number(),
  endedAt: z.number().nullable(),
  entries: z.array(EntrySchema).max(30),
})
export const FoodEntrySchema = z.object({
  id,
  date: day,
  at: z.number(),
  name: text().min(1),
  portion: text(80),
  amounts: z.array(z.number().finite().min(0).nullable()).max(60),
  source: z.enum(['usda', 'photo', 'custom', 'supplement']),
  ref: text(80).optional(),
  grams: amount.optional(),
  group: text(80).optional(),
})
export const SavedFoodSchema = z.object({
  id,
  name: text().min(1),
  portion: text(80),
  amounts: z.array(z.number().finite().min(0).nullable()).max(60),
  supplement: z.boolean(),
})
export const EventSchema = z.object({
  id,
  series: text(80).optional(),
  type: z.enum(['class', 'workout', 'event']),
  title: text().min(1),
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
  water: amount.optional(),
  sleep: z.number().min(0).max(24).optional(),
  weight: amount.optional(),
  mood: z.number().int().min(1).max(5).optional(),
  energy: z.number().int().min(1).max(5).optional(),
  habits: z.array(id).max(60).optional(),
  notes: z
    .array(z.object({ id, at: z.number(), text: text(500), minutes: amount.optional() }))
    .max(500)
    .optional(),
})

export const StateSchema = z.object({
  version: z.literal(1),
  gym: id,
  body: z.enum(['male', 'female']),
  theme: z.enum(['system', 'light', 'dark']),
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
  habits: z.array(z.object({ id, name: text(60).min(1) })).max(60),
  courses: z.array(z.object({ id, name: text(120).min(1), goal: z.number().min(0).max(80) })).max(40),
  studied: z.array(z.object({ id, course: id, date: day, minutes: amount })),
  timer: z.object({ course: id, startedAt: z.number() }).nullable(),
  tasks: z.array(z.object({ id, title: text().min(1), course: text(80).nullable(), due: day.nullable(), done: z.boolean() })),
  events: z.array(EventSchema),
  backedUpAt: z.number().nullable(),
})
export type State = z.infer<typeof StateSchema>
export type Session = z.infer<typeof SessionSchema>
export type Entry = z.infer<typeof EntrySchema>
export type LoggedSet = z.infer<typeof SetSchema>
export type FoodEntry = z.infer<typeof FoodEntrySchema>
export type SavedFood = z.infer<typeof SavedFoodSchema>
export type CalendarEvent = z.infer<typeof EventSchema>
export type DayLog = z.infer<typeof DayLogSchema>

export const emptyState = (): State => ({
  version: 1,
  gym: 'depaul-loop',
  body: 'male',
  theme: 'system',
  goals: { kcal: 2400, protein: 160, carbs: 260, fat: 75, water: 100, sleep: 8 },
  checks: {},
  week: ['push', 'pull', 'legs', 'push', 'pull', 'legs', null],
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
  backedUpAt: null,
})
