import { describe, expect, it } from 'vitest'
import { merge, sameAs, seen } from '../../src/lib/merge.ts'
import { cleanPhone, showPhone } from '../../src/lib/phone.ts'
import { emptyState, readState, type Profile, type State } from '../../src/lib/schema.ts'
import { feet, targets, whole } from '../../src/lib/targets.ts'
import { pack, read } from '../../src/lib/transfer.ts'

const born = new Date().getFullYear() - 20
const sam = { name: 'Sam', born, height: 70, activity: 'active', goal: 'keep' } as const satisfies Profile
const food = (id: string, at = 1) => ({ id, date: '2026-05-13', at, name: id, portion: '1', amounts: [1], source: 'usda' as const })

describe('targets', () => {
  it('matches the equation worked by hand', () => {
    // 180 lb is 81.65 kg and 70 in is 177.8 cm: 816.5 + 1111.3 - 100 + 5 = 1832.7, times 1.55 = 2840.7
    expect(targets(sam, 'male', 180).kcal).toBe(2850)
    expect(targets({ ...sam, goal: 'lose' }, 'male', 180).kcal).toBe(2350)
    expect(targets({ ...sam, goal: 'gain' }, 'male', 180).kcal).toBe(3150)
  })
  it('macros add up to about the calories', () => {
    const t = targets(sam, 'female', 140)
    expect(Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal)).toBeLessThan(40)
  })
  it('never tells a minor or someone already light to eat less than they burn', () => {
    const teen = { ...sam, born: born + 4, goal: 'lose' as const }
    expect(targets(teen, 'male', 160).kcal).toBe(targets({ ...teen, goal: 'keep' }, 'male', 160).kcal)
    expect(targets(teen, 'male', 160).note).toMatch(/18/)
    expect(targets({ ...sam, goal: 'lose' }, 'male', 120).note).toMatch(/light/)
  })
  it('holds a floor for small people who want to lose', () => {
    const small = { ...sam, height: 60, born: born - 45, activity: 'sitting' as const, goal: 'lose' as const }
    const t = targets(small, 'female', 130)
    expect(t.kcal).toBeGreaterThanOrEqual(1200)
  })
  it('works nothing out until every question is answered', () => {
    expect(whole(null)).toBeNull()
    expect(whole({ ...sam, height: null })).toBeNull()
    expect(whole(sam)).toEqual(sam)
    expect(readState({ version: 1, profile: { ...sam, goal: null } })).toMatchObject({ damaged: false, state: { profile: { goal: null } } })
  })
  it('writes heights the way people say them', () => expect([feet(71), feet(72), feet(60)]).toEqual(['5′11″', '6′0″', '5′0″']))
})

it('reads phone numbers however they are typed', () => {
  for (const x of ['3125550142', '(312) 555-0142', '1 312 555 0142', '+1 312-555-0142']) expect(cleanPhone(x), x).toBe('+13125550142')
  expect(cleanPhone('+44 7700 900123')).toBe('+447700900123')
  for (const x of ['', '555 0142', '012 555 0142', 'call me']) expect(cleanPhone(x), x).toBeNull()
  expect(showPhone('+13125550142')).toBe('(312) 555-0142')
})

describe('two devices', () => {
  const both = { ...emptyState(), foods: [food('a')], days: { '2026-05-13': { water: 8 } } } as State
  const base = seen(both)
  it('keeps what each one added', () => {
    const phone = { ...both, foods: [...both.foods, food('b', 3)], days: { '2026-05-13': { water: 24 } } }
    const mac = { ...both, foods: [...both.foods, food('c', 2)], days: { '2026-05-13': { water: 8, sleep: 7 } } }
    const m = merge(phone, mac, base)
    expect(m.foods.map((f) => f.id)).toEqual(['a', 'c', 'b'])
    expect(m.days['2026-05-13']).toEqual({ water: 24, sleep: 7 })
    expect(sameAs(m, seen(merge(mac, phone, base)))).toBe(true)
  })
  it('passes a removal on, but never over a change', () => {
    const removed = { ...both, foods: [] }
    expect(merge(both, removed, base).foods).toEqual([])
    const changed = { ...both, foods: [{ ...food('a'), portion: '2' }] }
    expect(merge(removed, changed, base).foods[0]!.portion).toBe('2')
  })
  it('a new phone takes the account as it is, even habits that were removed', () => {
    const there = { ...both, habits: [], profile: sam, theme: 'light' as const }
    const m = merge(emptyState(), there, seen(emptyState()), 'there')
    expect(m).toMatchObject({ habits: [], profile: sam, theme: 'light', foods: [{ id: 'a' }] })
  })
  it('keeps what was logged before logging in', () => {
    const here = { ...emptyState(), foods: [food('z', 9)], goals: { ...both.goals, kcal: 1 } }
    const m = merge(here, { ...both, goals: { ...both.goals, kcal: 2 } }, seen(emptyState()), 'there')
    expect(m.foods.map((f) => f.id)).toEqual(['a', 'z'])
    expect(m.goals.kcal).toBe(2)
  })
  it('leaves reminder settings on the phone they belong to', () => {
    const on = { ...both, nag: { ...both.nag, on: true } }
    expect(merge(both, on, base).nag.on).toBe(false)
    expect(sameAs(on, base)).toBe(true)
  })
})

it('reads saves and backups from before profiles, modes and accounts', async () => {
  const { welcomed: _w, profile: _p, mode: _m, ...old } = { ...emptyState(), foods: [food('a')] }
  expect(readState(old)).toMatchObject({ damaged: false, state: { profile: null, mode: 'simple', foods: [{ id: 'a' }] } })
  for (const code of [JSON.stringify(old), await pack(old)])
    expect(await read(code)).toMatchObject({ kind: 'backup', state: { foods: [{ id: 'a' }] } })
})
