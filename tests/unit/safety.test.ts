import { describe, expect, it } from 'vitest'
import { splitDays } from '../../src/lib/dates.ts'
import { readPasted, SHARE_PROMPT } from '../../src/lib/foodphoto.ts'
import { timesPortion } from '../../src/lib/portion.ts'
import { nextSet } from '../../src/lib/progression.ts'
import { parseQuick } from '../../src/lib/quicklog.ts'
import { emptyState, readState } from '../../src/lib/schema.ts'
import { moveSession, startSession } from '../../src/lib/training.ts'
import { parseIcs, pack, read } from '../../src/lib/transfer.ts'
import { undoDay, undoEvents } from '../../src/lib/undo.ts'
import { equipmentAt } from '../../src/data/gyms.ts'

const food = (portion: string) => ({ id: 'f', date: '2026-05-13', at: 1, name: 'Pork', portion, amounts: [1], source: 'usda' as const })

describe('a save is never lost whole', () => {
  it('cuts long labels', () => {
    const { state, damaged } = readState({ ...emptyState(), foods: [food('x'.repeat(200))] })
    expect(damaged).toBe(false)
    expect(state.foods[0]!.portion).toHaveLength(80)
  })
  it('drops only the damaged record', () => {
    const { state, damaged } = readState({
      ...emptyState(),
      gym: 'blink-evanston',
      foods: [food('1 cup'), { id: 'bad' }],
      days: { '2026-05-13': { water: 8 }, x: 1 },
    })
    expect(damaged).toBe(true)
    expect(state).toMatchObject({ gym: 'blink-evanston', days: { '2026-05-13': { water: 8 } } })
    expect(state.foods).toHaveLength(1)
    expect(state.days).not.toHaveProperty('x')
  })
  it('survives nonsense', () => expect(readState(null).state).toEqual(emptyState()))
  it('comes back the same from a code', async () => {
    const s = { ...emptyState(), foods: [food('1 cup')] }
    expect(await read(await pack(s))).toEqual({ kind: 'backup', state: s })
  })
})

it('portion labels multiply instead of piling up', () => {
  expect(timesPortion('1 cup', 1.5)).toBe('1½ × 1 cup')
  expect(timesPortion('1½ × 1 cup', 2)).toBe('3 × 1 cup')
  expect(timesPortion('2 × 1 cup', 0.5)).toBe('1 cup')
  expect(timesPortion('x'.repeat(80), 2)).toHaveLength(80)
})

describe('gym changes mid-workout', () => {
  const start = () => startSession('s', 'pull', 'blink-evanston', '2026-05-13', 1, [], {})
  it('keeps swaps, weights and skips when equipment is corrected at the same gym', () => {
    const s = start()
    s.entries = s.entries.slice(1)
    s.entries[0]!.weight = 77
    expect(moveSession(s, 'blink-evanston', [], {})).toEqual(s)
  })
  it('keeps order and skips at a new gym, with nothing it lacks and no repeats', () => {
    const s = start()
    s.entries = s.entries.filter((_, i) => i !== 2)
    s.entries[1]!.done = [{ weight: 10, reps: 8, at: 1 }]
    const m = moveSession(s, 'dumbbells-only', [], {})
    expect(m.entries).toContainEqual(s.entries[1])
    expect(m.entries.map((e) => e.slot)).toEqual(s.entries.map((e) => e.slot).filter((x) => m.entries.some((e) => e.slot === x)))
    expect(new Set(m.entries.map((e) => e.exercise)).size).toBe(m.entries.length)
    expect(equipmentAt('dumbbells-only', {}).size).toBeGreaterThan(0)
  })
})

describe('progression', () => {
  const past = (date: string, weight: number, reps: number[], lo = 6, hi = 10) => ({
    date,
    lo,
    hi,
    sets: reps.map((r) => ({ weight, reps: r, at: 1 })),
  })
  it('keeps A and B day weights apart', () => {
    const h = [past('2026-05-10', 90, [8, 8, 8], 8, 12), past('2026-05-06', 100, [6, 6, 6, 6])]
    expect(nextSet('seated-row', 6, 10, 4, h, '2026-05-13')).toMatchObject({ weight: 100, target: 7 })
  })
  it('does not call a short session a plateau', () => {
    const h = [past('2026-05-10', 100, [7, 7]), past('2026-05-06', 100, [6, 6, 6, 6]), past('2026-05-02', 100, [6, 6, 6, 6])]
    expect(nextSet('seated-row', 6, 10, 4, h, '2026-05-13').weight).toBe(100)
  })
})

it('undo takes back one thing only', () => {
  const later = { water: 24, mood: 4, habits: ['read'] }
  expect(undoDay({ water: 8 }, { water: 16 }, later)).toEqual({ water: 16, mood: 4, habits: ['read'] })
  const e = (id: string) => ({ id, type: 'event' as const, title: id, date: '2026-05-13', start: null, end: null, location: '' })
  const [a, b] = [e('a'), e('b')]
  expect(undoEvents([a, b], [b], [])).toEqual([a])
})

it('study past midnight counts for both days', () => {
  expect(splitDays(new Date(2026, 4, 10, 23, 0).getTime(), 90)).toEqual([
    { date: '2026-05-10', minutes: 60 },
    { date: '2026-05-11', minutes: 30 },
  ])
})

it('quick lines are read the way people write them', () => {
  expect(parseQuick('ran 800m')).toEqual({ kind: 'note', text: 'ran 800m' })
  expect(parseQuick('slept 7 hours 30 minutes')).toEqual({ kind: 'sleep', hours: 7.5 })
})

it('nutrients a label leaves out stay unknown', () => {
  const m = readPasted('{"items":[{"name":"Bar","portion":"1 bar","grams":40,"confidence":"high","nutrients":{"kcal":200,"protein":0}}]}')
  expect(m.items[0]!.amounts.slice(0, 3)).toEqual([200, 0, null])
  expect(SHARE_PROMPT).toContain('"protein":null')
})

describe('calendar files', () => {
  const file = (...events: string[]) => `BEGIN:VCALENDAR\n${events.map((e) => `BEGIN:VEVENT\n${e}\nEND:VEVENT`).join('\n')}\nEND:VCALENDAR`
  const stamp = (d: Date) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000)
  it('shows a weekly class that began years ago', () => {
    const e = parseIcs(file(`UID:x\nSUMMARY:Lab\nDTSTART:${stamp(ago(700))}T100000\nDTEND:${stamp(ago(700))}T110000\nRRULE:FREQ=WEEKLY`))
    expect(e.length).toBeGreaterThan(50)
    expect(e.length).toBeLessThan(70)
  })
  it('a moved class replaces the original', () => {
    const [d, next] = [ago(-1), ago(-2)]
    const e = parseIcs(
      file(
        `UID:x\nSUMMARY:Lab\nDTSTART:${stamp(d)}T100000\nDTEND:${stamp(d)}T110000\nRRULE:FREQ=WEEKLY;COUNT=2`,
        `UID:x\nRECURRENCE-ID:${stamp(d)}T100000\nSUMMARY:Lab\nDTSTART:${stamp(next)}T120000\nDTEND:${stamp(next)}T130000`,
      ),
    )
    expect(e).toHaveLength(2)
    expect(new Set(e.map((x) => x.id)).size).toBe(2)
    expect(e.some((x) => x.start === '12:00')).toBe(true)
  })
})
