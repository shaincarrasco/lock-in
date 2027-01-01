import { afterEach, expect, it } from 'vitest'
import { addDays } from '../../src/lib/dates.ts'
import { blocking, setBlocking, waits } from '../../src/lib/gate.ts'
import { hide, unused } from '../../src/lib/layout.ts'
import { thin, type Nag } from '../../src/lib/nags.ts'
import { emptyState, readState, type State } from '../../src/lib/schema.ts'

const DAY = '2027-01-04'
const noon = new Date(2027, 0, 4, 12).getTime()
afterEach(() => setBlocking(null))

it('the iPhone app decides by itself whether anything waits, with no link', () => {
  const s = emptyState()
  expect(waits(s, noon)).toEqual([])
  setBlocking(true)
  expect(blocking(s)).toBe(true)
  expect(waits(s, noon).length).toBeGreaterThan(0)
  setBlocking(false)
  expect(waits({ ...s, gate: { key: 'k'.repeat(32) } }, noon)).toEqual([])
  // What the link is told does not depend on the app.
  expect(waits(s, noon, true).length).toBeGreaterThan(0)
})

it('keeps the closest reminders and spreads the rest over the week', () => {
  const nags: Nag[] = Array.from({ length: 500 }, (_, i) => ({ at: i, title: '', body: '', count: 1 }))
  const few = thin(nags)
  expect(few).toHaveLength(60)
  expect(few.slice(0, 40)).toEqual(nags.slice(0, 40))
  expect(few.at(-1)!.at).toBeGreaterThan(450)
  expect(few.map((n) => n.at)).toEqual([...new Set(few.map((n) => n.at))].sort((a, b) => a - b))
  expect(thin(nags.slice(0, 12))).toHaveLength(12)
})

/** Water every day for three weeks, sleep only in the first. */
const used = (o: Partial<State> = {}): State => ({
  ...emptyState(),
  days: Object.fromEntries(Array.from({ length: 21 }, (_, i) => [addDays(DAY, -i), { water: 20, ...(i > 15 && { sleep: 8 }) }])),
  ...o,
})
it('offers to hide what has been empty for two weeks, and nothing that is used', () => {
  const ids = unused(used(), DAY)
  expect(ids).toContain('sleep')
  expect(ids).toContain('study')
  expect(ids).not.toContain('water')
  expect(ids).not.toContain('workout')
  expect(ids).not.toContain('history')
})
it('does not ask someone new, someone who was away, or someone who just said no', () => {
  expect(unused(emptyState(), DAY)).toEqual([])
  expect(unused(used({ days: { [DAY]: { water: 1 }, [addDays(DAY, -1)]: { water: 1 } } }), DAY)).toEqual([])
  expect(unused(used(), addDays(DAY, 30))).toEqual([])
  expect(unused(used({ parts: { order: [], off: [], asked: addDays(DAY, -3) } }), DAY)).toEqual([])
})
it('hiding also clears the app bar, keeps the log, and survives a save', () => {
  const s = used()
  const after = { ...s, ...hide(s, ['study', 'sleep'], DAY) }
  expect(after.tabsOff).toEqual(['study'])
  expect(after.days).toBe(s.days)
  expect(unused(after, DAY)).toEqual([])
  const back = readState(JSON.parse(JSON.stringify(after)))
  expect(back.damaged).toBe(false)
  expect(back.state.parts).toEqual(after.parts)
})
