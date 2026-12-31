import { z } from 'zod'
import { gymById } from '../data/gyms.ts'
import { EventSchema, readState, type CalendarEvent, type State } from './schema.ts'
import { toDay } from './dates.ts'

const PREFIX = 'lockin1.'

const toB64 = (b: Uint8Array) => {
  let s = ''
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
const fromB64 = (s: string) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
const pipe = async (data: Uint8Array<ArrayBuffer>, t: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(t)).arrayBuffer())

/** A short text code that carries data between Safari, the home screen app and other devices. */
export const pack = async (value: unknown): Promise<string> =>
  PREFIX + toB64(await pipe(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream('gzip')))
export const unpack = async (code: string): Promise<unknown> =>
  JSON.parse(new TextDecoder().decode(await pipe(fromB64(code.slice(PREFIX.length)), new DecompressionStream('gzip'))))

const at = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)
const ScheduleSchema = z.object({
  events: z
    .array(
      z.object({
        id: z.string().max(80),
        type: z.enum(['class', 'workout', 'event']),
        ref: z.string().max(80).optional(),
        title: z.string().max(200),
        start: at,
        end: at,
        location: z.string().max(300).default(''),
        focus: z.enum(['push', 'pull', 'legs']).optional(),
        gym: z.string().max(80).optional(),
        optional: z.boolean().optional(),
        tentative: z.boolean().optional(),
      }),
    )
    .max(3000),
  classes: z
    .array(z.object({ id: z.string().max(80), code: z.string().max(40), title: z.string().max(120) }))
    .max(40)
    .default([]),
  daysOff: z
    .array(z.object({ date: z.string().optional(), start: z.string().optional(), end: z.string().optional(), title: z.string().max(200) }))
    .max(60)
    .default([]),
  deadlines: z
    .array(z.object({ date: z.string(), title: z.string().max(200) }))
    .max(60)
    .default([]),
})

export type Incoming = { kind: 'backup'; state: State } | { kind: 'schedule'; events: CalendarEvent[]; courses: State['courses'] }

export class ImportError extends Error {}

/** Reads a backup, a schedule file, a code, or an .ics calendar. Everything is checked before it is used. */
export async function read(input: string): Promise<Incoming> {
  let text = input.trim()
  const hash = text.indexOf('#setup=')
  if (hash >= 0) text = text.slice(hash + 7)
  if (!text) throw new ImportError('Nothing to import yet. Paste a code or choose a file.')
  if (text.startsWith('BEGIN:VCALENDAR')) return { kind: 'schedule', events: parseIcs(text), courses: [] }
  let data: unknown
  try {
    data = text.startsWith(PREFIX) ? await unpack(text) : JSON.parse(text)
  } catch {
    throw new ImportError('That code is cut off or is not from Lock In. Copy the whole thing and try again.')
  }
  // An older backup is missing whatever was added since, so it is filled in rather than refused.
  if (typeof data === 'object' && data !== null && 'version' in data && 'sessions' in data && 'days' in data)
    return { kind: 'backup', state: readState(data).state }
  const s = ScheduleSchema.safeParse(data)
  if (!s.success) throw new ImportError('That file does not look like a schedule or a Lock In backup.')
  return { kind: 'schedule', ...fromSchedule(s.data) }
}

function fromSchedule(s: z.infer<typeof ScheduleSchema>): { events: CalendarEvent[]; courses: State['courses'] } {
  const allDay = (id: string, date: string, title: string): CalendarEvent => ({
    id,
    type: 'event',
    title,
    date,
    start: null,
    end: null,
    location: '',
  })
  const events: CalendarEvent[] = s.events.map((e) => ({
    id: e.id,
    series: e.ref,
    type: e.type,
    title: e.title,
    // Wall-clock time as written. The offset already matches the place the event happens.
    date: e.start.slice(0, 10),
    start: e.start.slice(11, 16),
    end: e.end.slice(11, 16),
    location: e.location,
    ...(e.focus && { focus: e.focus }),
    ...(e.gym && { gym: gymById(e.gym).id }),
    ...(e.optional && { optional: true }),
    ...(e.tentative && { tentative: true }),
  }))
  for (const d of s.daysOff) {
    const from = d.date ?? d.start
    if (!from) continue
    const last = new Date(`${d.end ?? from}T12:00`)
    for (const x = new Date(`${from}T12:00`); x <= last; x.setDate(x.getDate() + 1))
      events.push(allDay(`off-${toDay(x)}-${d.title}`.slice(0, 80), toDay(x), d.title))
  }
  for (const d of s.deadlines) events.push(allDay(`due-${d.date}-${d.title}`.slice(0, 80), d.date, d.title))
  return {
    events: z.array(EventSchema).parse(events),
    courses: s.classes.map((c) => ({ id: c.id, name: `${c.code} ${c.title}`.slice(0, 120), goal: 6 })),
  }
}

/** Outlook ids are long and start alike, so cutting them would mix events up. */
function shortId(s: string): string {
  if (s.length <= 60) return s
  let a = 7
  let b = 31
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 2654435761)
    b = Math.imul(b ^ s.charCodeAt(i), 1597334677)
  }
  return `ics-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`
}

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
/** Enough of iCalendar for school and Google exports: single events and weekly repeats. */
export function parseIcs(text: string): CalendarEvent[] {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)
  const out: CalendarEvent[] = []
  // One moved class out of a weekly series replaces the original.
  const changed: CalendarEvent[] = []
  let cur: Record<string, string> | null = null
  let skip: string[] = []
  const stamp = (v: string): { date: Date; timed: boolean } => {
    const m = v.match(/(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{2}(Z)?)?/)
    if (!m) throw new ImportError('A date in that calendar file could not be read.')
    const [y, mo, d, h, mi] = [m[1], m[2], m[3], m[4] ?? 12, m[5] ?? 0].map(Number) as [number, number, number, number, number]
    return { date: m[6] ? new Date(Date.UTC(y, mo - 1, d, h, mi)) : new Date(y, mo - 1, d, h, mi), timed: !!m[4] }
  }
  const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const clean = (s = '') =>
    s
      .replace(/\\n/gi, ' ')
      .replace(/\\([,;\\])/g, '$1')
      .trim()
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      cur = {}
      skip = []
      continue
    }
    if (!cur) continue
    if (line === 'END:VEVENT') {
      if (cur.DTSTART) {
        const s = stamp(cur.DTSTART)
        const end = cur.DTEND ? stamp(cur.DTEND) : null
        const uid = shortId(cur.UID ?? `${cur.DTSTART}-${cur.SUMMARY}`)
        const moved = cur['RECURRENCE-ID'] ? toDay(stamp(cur['RECURRENCE-ID']).date) : null
        const rule = Object.fromEntries(
          (cur.RRULE ?? '')
            .split(';')
            .filter(Boolean)
            .map((p) => p.split('=') as [string, string]),
        )
        const dates: Date[] = []
        if (rule.FREQ === 'WEEKLY') {
          const days = rule.BYDAY ? rule.BYDAY.split(',').map((d) => DAYS.indexOf(d)) : [s.date.getDay()]
          const until = rule.UNTIL ? stamp(rule.UNTIL).date : null
          if (until && !rule.UNTIL!.includes('T')) until.setHours(23, 59)
          const max = rule.COUNT ? Number(rule.COUNT) : Infinity
          // A class that began years ago still shows, up to a year ahead.
          const horizon = new Date(Math.max(Date.now(), s.date.getTime()) + 371 * 86_400_000)
          let count = 0
          const every = Number(rule.INTERVAL ?? 1)
          const week0 = new Date(s.date)
          week0.setDate(week0.getDate() - ((week0.getDay() + 6) % 7))
          for (let i = 0; count < max; i++) {
            const d = new Date(s.date)
            d.setDate(d.getDate() + i)
            if ((until && d > until) || d > horizon) break
            const w = Math.floor(Math.round((d.getTime() - week0.getTime()) / 86_400_000) / 7)
            if (days.includes(d.getDay()) && w % every === 0) {
              count++
              if (d.getTime() > Date.now() - 60 * 86_400_000) dates.push(d)
            }
          }
        } else dates.push(s.date)
        for (const d of dates) {
          const date = toDay(d)
          if (skip.includes(date)) continue
          const event: CalendarEvent = {
            id: `${uid}-${moved ?? date}`,
            ...((rule.FREQ || moved) && { series: uid }),
            type: 'event',
            title: clean(cur.SUMMARY).slice(0, 200) || 'Untitled',
            date,
            start: s.timed ? hm(d) : null,
            end: s.timed && end ? hm(end.date) : null,
            location: clean(cur.LOCATION).slice(0, 300),
          }
          ;(moved ? changed : out).push(event)
        }
      }
      cur = null
      continue
    }
    const i = line.indexOf(':')
    const key = line.slice(0, i).split(';')[0]!
    if (key === 'EXDATE')
      skip.push(
        ...line
          .slice(i + 1)
          .split(',')
          .map((v) => toDay(stamp(v).date)),
      )
    else cur[key] = line.slice(i + 1)
  }
  const events = [...new Map([...out, ...changed].map((e) => [e.id, e])).values()]
  if (!events.length) throw new ImportError('No events found in that calendar file.')
  return z.array(EventSchema).parse(events)
}

/** Re-importing replaces the same events instead of doubling them. */
export function mergeSchedule(s: State, inc: Extract<Incoming, { kind: 'schedule' }>): Partial<State> {
  const ids = new Set(inc.events.map((e) => e.id))
  const known = new Set(s.courses.map((c) => c.id))
  return {
    events: [...s.events.filter((e) => !ids.has(e.id)), ...inc.events],
    courses: [...s.courses, ...inc.courses.filter((c) => !known.has(c.id))],
  }
}
