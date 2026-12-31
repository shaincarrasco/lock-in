import { toast } from 'sonner'
import type { Day } from '../../lib/dates.ts'
import { parseQuick } from '../../lib/quicklog.ts'
import type { DayLog } from '../../lib/schema.ts'
import { getState, newId, updateDay } from '../../lib/store.ts'
import { body, drink, lb, metric, water } from '../../lib/units.ts'
import { undoDay } from '../../lib/undo.ts'

export const change = (day: Day, message: string, f: (d: DayLog) => DayLog, id?: string) => {
  const before = getState().days[day] ?? {}
  const after = f(before)
  updateDay(day, () => after)
  toast(message, { ...(id && { id }), action: { label: 'Undo', onClick: () => updateDay(day, (now) => undoDay(before, after, now)) } })
}
/** One toast for each dial, so turning it back and forth never stacks them. */
export const set = (day: Day, what: 'sleep' | 'weight', n: number) =>
  change(day, what === 'sleep' ? `Slept ${n} h` : `Weight ${body(n)} ${lb()}`, (d) => ({ ...d, [what]: n }), what)
export function quickLog(text: string, day: Day): void {
  const q = parseQuick(text, metric())
  if (!q) return
  if (q.kind === 'water') change(day, `${water(q.oz)} ${drink()} of water`, (d) => ({ ...d, water: (d.water ?? 0) + q.oz }))
  else if (q.kind === 'sleep') change(day, `Slept ${q.hours} h`, (d) => ({ ...d, sleep: q.hours }))
  else if (q.kind === 'weight') change(day, `Weight ${body(q.lb)} ${lb()}`, (d) => ({ ...d, weight: q.lb }))
  else if (q.kind === 'mood' || q.kind === 'energy')
    change(day, `${q.kind === 'mood' ? 'Mood' : 'Energy'} ${q.value} of 5`, (d) => ({ ...d, [q.kind]: q.value }))
  else
    change(day, 'Added to your day', (d) => ({
      ...d,
      notes: [...(d.notes ?? []), { id: newId(), at: Date.now(), text: q.text.slice(0, 500), ...(q.minutes && { minutes: q.minutes }) }],
    }))
}
