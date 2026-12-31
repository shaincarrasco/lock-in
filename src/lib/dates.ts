/** Calendar days are plain 'YYYY-MM-DD' strings in local time, so DST can never shift them. */
export type Day = string

const pad = (n: number) => String(n).padStart(2, '0')
export const toDay = (d: Date): Day => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = (): Day => toDay(new Date())
/** Noon keeps the date stable through every DST change. */
export const fromDay = (day: Day): Date => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y!, m! - 1, d!, 12)
}
export const addDays = (day: Day, n: number): Day => {
  const d = fromDay(day)
  d.setDate(d.getDate() + n)
  return toDay(d)
}
export const diffDays = (a: Day, b: Day): number => Math.round((fromDay(b).getTime() - fromDay(a).getTime()) / 86_400_000)
/** 0 = Monday … 6 = Sunday */
export const weekday = (day: Day): number => (fromDay(day).getDay() + 6) % 7
export const weekOf = (day: Day): Day[] => {
  const start = addDays(day, -weekday(day))
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const

const fmt = (opts: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('en-US', opts)
  return (day: Day) => f.format(fromDay(day))
}
export const longDate = fmt({ weekday: 'long', month: 'long', day: 'numeric' })
export const shortDate = fmt({ month: 'short', day: 'numeric' })
export const monthYear = fmt({ month: 'long', year: 'numeric' })
export const shortWeekday = fmt({ weekday: 'short' })

export function relativeDay(day: Day, now: Day = today()): string {
  const n = diffDays(now, day)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  if (n > 1 && n < 7) return fmt({ weekday: 'long' })(day)
  return shortDate(day)
}

/** 'HH:MM' to minutes after midnight. */
export const toMin = (t: string): number => {
  const [h, m] = t.split(':').map(Number)
  return h! * 60 + m!
}
export const fromMin = (n: number): string => `${pad(Math.floor(n / 60) % 24)}:${pad(n % 60)}`
export const clock = (t: string): string => {
  const [h, m] = t.split(':').map(Number)
  const h12 = h! % 12 || 12
  return `${h12}${m ? ':' + pad(m) : ''} ${h! < 12 ? 'AM' : 'PM'}`
}
export const timeOf = (ms: number): string => {
  const d = new Date(ms)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export const duration = (min: number): string => {
  const m = Math.max(0, Math.round(min))
  if (m < 60) return `${m} min`
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`
}
export const countdown = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${pad(s % 60)}`
}
export const stopwatch = (ms: number): string => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  return h ? `${h}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`
}
/** Minutes from a moment on, split at midnight so each day gets its own. */
export function splitDays(start: number, minutes: number): { date: Day; minutes: number }[] {
  const d = new Date(start)
  const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
  const first = Math.min(minutes, Math.round((midnight - start) / 60_000))
  return [
    { date: toDay(d), minutes: first },
    { date: toDay(new Date(midnight)), minutes: minutes - first },
  ].filter((p) => p.minutes > 0)
}
