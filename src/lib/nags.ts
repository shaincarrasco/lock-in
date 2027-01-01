import { openUntil, waits } from './gate.ts'
import { FOCUS_INFO } from '../data/plan.ts'
import { isSpot, routineFor } from '../data/recovery.ts'
import { eventsOn } from './calendar.ts'
import { addDays, fromDay, toDay, toMin, type Day } from './dates.ts'
import { push } from './push.ts'
import type { State } from './schema.ts'
import { planFor } from './training.ts'

/** Everything the app can chase, in the order it sits on Today. */
export const NAGS = [
  { id: 'workout', name: 'Workout' },
  { id: 'sleep', name: 'Sleep' },
  { id: 'weight', name: 'Weight' },
  { id: 'water', name: 'Water' },
  { id: 'food', name: 'Food' },
  { id: 'stack', name: 'Supplements' },
  { id: 'habits', name: 'Habits' },
  { id: 'study', name: 'Study' },
  { id: 'tasks', name: 'To-dos' },
  { id: 'sore', name: 'Sore spots' },
  { id: 'mood', name: 'Mood' },
] as const
export type NagId = (typeof NAGS)[number]['id']
export type Missing = { id: NagId; short: string; text: string }

const names = (list: string[]) => (list.length > 2 ? `${list.slice(0, 2).join(', ')} and ${list.length - 2} more` : list.join(' and '))

/** What should have been logged by this minute of this day and was not. */
export function missing(s: State, day: Day, min: number): Missing[] {
  const log = s.days[day] ?? {}
  const out: Missing[] = []
  const add = (id: NagId, short: string, text = short) => {
    if (!s.nag.off.includes(id) && !s.parts.off.includes(id)) out.push({ id, short, text })
  }

  const plan = planFor(day, s)
  if (plan.focus && !plan.done && !s.active && !plan.event?.optional && !log.off && min >= toMin(plan.event?.start ?? '17:00'))
    add('workout', FOCUS_INFO[plan.focus].name, `Go do ${FOCUS_INFO[plan.focus].name.toLowerCase()}`)
  if (!log.sleep) add('sleep', 'Sleep', 'How long did you sleep?')
  if (!log.weight) add('weight', 'Weight', 'Step on the scale')

  // Water should keep pace with the day, from 8 AM to 9 PM, with a fifth of the goal to spare.
  const pace = Math.min(1, Math.max(0, (min - 480) / 780)) - 0.2
  if (s.goals.water > 0 && (log.water ?? 0) < s.goals.water * pace) add('water', 'Water', 'Drink water')

  const eaten = s.foods.filter((f) => f.date === day && f.source !== 'supplement')
  const last = Math.max(0, ...eaten.map((f) => new Date(f.at)).map((d) => (toDay(d) === day ? d.getHours() * 60 + d.getMinutes() : 0)))
  if (min >= 600 && min <= 1260 && (!eaten.length || min - last >= 300))
    add('food', eaten.length ? 'Next meal' : 'Food', eaten.length ? 'Log your next meal' : 'Log what you ate')

  const took = new Set(s.foods.filter((f) => f.date === day).map((f) => f.ref))
  const stack = s.saved.filter((f) => f.supplement && !took.has(f.id))
  if (stack.length && min >= 600) add('stack', 'Supplements', `Take ${names(stack.map((f) => f.name))}`)

  const habits = s.habits.filter((h) => !log.habits?.includes(h.id))
  if (habits.length && min >= 1140) add('habits', 'Habits', `Still to do: ${names(habits.map((h) => h.name.toLowerCase()))}`)

  if (s.courses.length && !s.timer && min >= 1080 && !s.studied.some((x) => x.date === day))
    add('study', 'Study', 'You have not studied today')

  const due = s.tasks.filter((t) => !t.done && t.due && t.due <= day)
  if (due.length && min >= 900) add('tasks', due.length > 1 ? `${due.length} to-dos` : 'To-do', `Due: ${names(due.map((t) => t.title))}`)

  // Soreness shows up a day or two after training, so that is when it is worth asking.
  const trained = s.sessions.some((x) => x.date === addDays(day, -1) || x.date === addDays(day, -2))
  if (log.sore === undefined && trained && min >= 600) add('sore', 'Sore?', 'Anything sore?')
  else if (routineFor((log.sore ?? []).filter(isSpot)).length && !log.recovered && min >= 1140)
    add('sore', 'Recovery', 'Do your recovery moves')

  if (!log.mood && min >= 1230) add('mood', 'Mood', 'How do you feel?')
  return out
}

export type Nag = { at: number; title: string; body: string; count: number }
const TITLES = [
  (n: number) => (n === 1 ? '1 thing to log' : `${n} things to log`),
  () => 'Still waiting',
  () => 'Not logged yet',
  () => 'This stops when you log it',
]

/**
 * Every reminder for the coming days, as if nothing more gets logged. Logging something changes the answer,
 * so the plan is made again after every change. It stays quiet during classes and workouts.
 */
export function planNags(s: State, now: number, days = 7): Nag[] {
  if (!s.nag.on) return []
  const out: Nag[] = []
  const from = toMin(s.nag.from)
  const to = toMin(s.nag.to) > from ? toMin(s.nag.to) : 1439
  const today = toDay(new Date(now))
  const training = s.active ? s.active.startedAt + 3 * 3_600_000 : 0
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i)
    const busy = eventsOn(s.events, day).filter((e) => e.type === 'class' && e.start && e.end)
    let n = 0
    for (let min = from; min <= to; min += s.nag.every) {
      const d = fromDay(day)
      d.setHours(0, min, 0, 0)
      const at = d.getTime()
      if (at <= now || at < training || busy.some((e) => min >= toMin(e.start!) && min < toMin(e.end!))) continue
      const list = missing(s, day, min)
      if (!list.length) continue
      const body = list.slice(0, 4).map((m) => m.text)
      if (list.length > 4) body.push(`and ${list.length - 4} more`)
      // A new line about once a day keeps the plan small.
      const line = push(s, day, list[0]!.id)
      const said = body.join('. ')
      out.push({ at, title: TITLES[n++ % TITLES.length]!(list.length), body: line ? `${said}. ${line}` : said, count: list.length })
    }
  }
  const until = openUntil(s, now)
  // Only when something locks at that moment: not after the workout, and not at midnight.
  if (until && waits(s, now).some(([start]) => start === until))
    out.push({ at: until, title: 'Your minutes are up', body: 'The apps wait again. More push-ups, or the workout?', count: 1 })
  return out.sort((a, b) => a.at - b.at)
}

/**
 * An iPhone app may only have 64 notifications waiting. The closest ones matter most, so most go there, and the rest
 * are spread over the days after, for someone who does not open the app.
 */
export function thin(nags: Nag[], most = 60, close = 40): Nag[] {
  if (nags.length <= most) return nags
  const later = nags.slice(close)
  const room = most - close
  return [...nags.slice(0, close), ...Array.from({ length: room }, (_, i) => later[Math.floor((i * later.length) / room)]!)]
}
