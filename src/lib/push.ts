import { FOCUS_INFO } from '../data/plan.ts'
import { PUSH, type About } from '../data/push.ts'
import { addDays, duration, weekOf, type Day } from './dates.ts'
import type { State } from './schema.ts'
import { planFor } from './training.ts'

const times = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`

/** True things from someone's own log that are worth hearing. Never a streak that one bad day can wipe out. */
export function facts(s: State, day: Day, about: About): string[] {
  const week = weekOf(day)
  const before = weekOf(addDays(day, -7))
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(day, -i - 1))
  const out: string[] = []
  if (about === 'workout' || about === 'rest' || about === 'clear') {
    const n = s.sessions.filter((x) => week.includes(x.date)).length
    const old = s.sessions.filter((x) => before.includes(x.date)).length
    if (n && n > old && old) out.push(`${times(n, 'workout')} this week, more than all of last week.`)
    else if (n > 1) out.push(`${times(n, 'workout')} this week already.`)
    if (about === 'workout') {
      if (n && n === old) out.push('One more and you beat last week.')
      const last = s.sessions.reduce((d, x) => (x.date > d && x.date < day ? x.date : d), '')
      if (last && last < addDays(day, -5)) out.push('It has been a while. Today is the one that restarts it.')
      const focus = planFor(day, s).focus
      const same = focus ? s.sessions.filter((x) => x.focus === focus && x.date < day).at(-1) : null
      const sets = same?.entries.reduce((t, e) => t + e.done.length, 0) ?? 0
      if (focus && sets > 3) out.push(`Last ${FOCUS_INFO[focus].name.toLowerCase()} day you did ${sets} sets. Match it.`)
    }
  }
  if (about === 'study') {
    const min = s.studied.filter((x) => week.includes(x.date)).reduce((t, x) => t + x.minutes, 0)
    if (min >= 30) out.push(`${duration(min)} studied this week. Keep it moving.`)
  }
  if (about === 'habits') {
    const n = last7.filter((d) => s.days[d]?.habits?.length).length
    if (n > 2) out.push(`You kept a habit on ${n} of the last 7 days.`)
  }
  if (about === 'water' && s.goals.water > 0) {
    const n = last7.filter((d) => (s.days[d]?.water ?? 0) >= s.goals.water).length
    if (n > 2) out.push(`You hit your water on ${n} of the last 7 days.`)
  }
  if (about === 'food') {
    const n = last7.filter((d) => s.foods.some((f) => f.date === d && f.source !== 'supplement')).length
    if (n > 2) out.push(`You logged food on ${n} of the last 7 days.`)
  }
  if (about === 'sleep') {
    const slept = last7.map((d) => s.days[d]?.sleep).filter((x) => x !== undefined)
    const good = slept.filter((x) => x >= s.goals.sleep).length
    if (good > 2) out.push(`You slept enough on ${good} of the last 7 nights.`)
  }
  return out
}

/** Their own reason fits the big things, not a glass of water. */
const BIG = new Set<About>(['workout', 'study', 'habits', 'rest', 'clear'])

/**
 * One line for right now, or null when they turned it off. It stays the same all day, so it reads like a thought
 * and not like a slideshow. `turn` moves on to the next one, for reminders that repeat.
 */
export function push(s: State, day: Day, about: About, turn = 0): string | null {
  const { tone, why } = s.drive
  if (tone === 'off') return null
  const lines = PUSH[tone][about]
  const mine = why.trim() && BIG.has(about) ? [`Your reason: ${why.trim()}`] : []
  const all = [...mine, ...facts(s, day, about), ...lines]
  let n = turn
  for (const c of day + about) n = (n * 31 + c.charCodeAt(0)) % 100_003
  return all[(n + turn) % all.length]!
}
