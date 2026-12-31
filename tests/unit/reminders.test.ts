import { describe, expect, it } from 'vitest'
import { missing, planNags } from '../../src/lib/nags.ts'
import { pack, readSender } from '../../src/lib/reminders.ts'
import { emptyState, type State } from '../../src/lib/schema.ts'
import { fromB64, seal, toB64 } from '../../src/lib/webpush.ts'

const DAY = '2026-05-13'
const at = (h: number, m = 0) => new Date(2026, 4, 13, h, m).getTime()
const state = (change: Partial<State> = {}): State => ({
  ...emptyState(),
  nag: { on: true, every: 10, from: '08:00', to: '22:00', off: [] },
  ...change,
})
const ids = (s: State, min: number) => missing(s, DAY, min).map((m) => m.id)
const food = (h: number, source: 'usda' | 'supplement' = 'usda', ref?: string) => ({
  id: String(h),
  date: DAY,
  at: at(h),
  name: 'x',
  portion: '',
  amounts: [],
  source,
  ...(ref && { ref }),
})

describe('what is missing', () => {
  it('asks for each thing once its time has come', () => {
    expect(ids(state(), 8 * 60)).toEqual(['sleep', 'weight'])
    expect(ids(state(), 13 * 60)).toEqual(['sleep', 'weight', 'water', 'food'])
    expect(ids(state(), 21 * 60)).toEqual(['workout', 'sleep', 'weight', 'water', 'food', 'habits', 'mood'])
  })
  it('stops asking for what was logged', () => {
    const s = state({
      days: { [DAY]: { sleep: 7, weight: 170, water: 100, mood: 3, habits: ['read', 'stretch', 'outside'] } },
      foods: [food(20)],
      week: [null, null, null, null, null, null, null],
    })
    expect(ids(s, 21 * 60)).toEqual([])
  })
  it('asks for the next meal five hours after the last, and a supplement is not a meal', () => {
    expect(ids(state({ foods: [food(9)] }), 13 * 60)).not.toContain('food')
    expect(ids(state({ foods: [food(9)] }), 14 * 60)).toContain('food')
    expect(ids(state({ foods: [food(12, 'supplement')] }), 13 * 60)).toContain('food')
  })
  it('chases supplements until they are taken', () => {
    const saved = [{ id: 'c', name: 'Creatine', portion: '5 g', amounts: [], supplement: true }]
    expect(ids(state({ saved }), 700)).toContain('stack')
    expect(ids(state({ saved, foods: [food(9, 'supplement', 'c')] }), 700)).not.toContain('stack')
  })
  it('leaves out what was turned off', () => {
    const s = state()
    s.nag.off = ['sleep']
    expect(ids(s, 480)).toEqual(['weight'])
  })
})

describe('the plan', () => {
  it('repeats at the chosen pace, only in the chosen hours, for the coming week', () => {
    const plan = planNags(state(), at(9, 5))
    expect(plan[0]!.at).toBe(at(9, 10))
    expect(plan[1]!.at).toBe(at(9, 20))
    const hours = plan.map((n) => new Date(n.at).getHours() * 60 + new Date(n.at).getMinutes())
    expect(Math.min(...hours)).toBe(480)
    expect(Math.max(...hours)).toBe(1320)
    expect(new Set(plan.map((n) => new Date(n.at).getDate())).size).toBe(7)
  })
  it('stays quiet in class, in a workout and when off', () => {
    const events = [{ id: 'e', type: 'class' as const, title: 'x', date: DAY, start: '10:00', end: '11:30', location: '' }]
    const inClass = planNags(state({ events }), at(9)).filter((n) => n.at >= at(10) && n.at < at(11, 30))
    expect(inClass).toEqual([])
    const s = state()
    s.nag.on = false
    expect(planNags(s, at(9))).toEqual([])
  })
  it('changes as soon as something is logged', () => {
    const before = planNags(state(), at(9))[0]!
    const after = planNags(state({ days: { [DAY]: { sleep: 7 } } }), at(9))[0]!
    expect(before.count - after.count).toBe(1)
    expect(after.body).not.toContain('sleep')
  })
  it('fits in one small request', async () => {
    const keys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
    const p256dh = toB64(new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey)))
    const s = state()
    s.nag.every = 5
    Object.assign(globalThis, { location: new URL('https://example.com/lock-in/') })
    const p = await pack(planNags(s, at(7)), { p256dh, auth: toB64(new Uint8Array(16)) })
    expect(p.messages.length).toBeLessThan(100)
    expect(JSON.stringify(p).length).toBeLessThan(60_000)
  })
})

it('seals a message exactly as the example in RFC 8291', async () => {
  const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'
  const raw = fromB64(pub)
  const jwk = { kty: 'EC', crv: 'P-256', x: toB64(raw.slice(1, 33)), y: toB64(raw.slice(33)), ext: true }
  const curve = { name: 'ECDH', namedCurve: 'P-256' }
  const keys = {
    publicKey: await crypto.subtle.importKey('jwk', jwk, curve, true, []),
    privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, curve, true, [
      'deriveBits',
    ]),
  }
  const phone = {
    p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
    auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  }
  expect(await seal('When I grow up, I want to be a watermelon', phone, { keys, salt: fromB64('DGv6ra1nlYgDCS1FRnbzlw') })).toBe(
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
  )
})

it('reads only a whole reminder code for a Neon address', () => {
  const key = toB64(new Uint8Array(65))
  const code = (url: string, k = key) => toB64(new TextEncoder().encode(`${url} secret ${k}`))
  expect(readSender(`https://x/#remind=${code('https://br-a-nag.compute.c-2.us-east-2.aws.neon.tech/')}`)?.secret).toBe('secret')
  expect(readSender(code('https://evil.example/'))).toBeNull()
  expect(readSender(code('https://a.neon.tech/', 'short'))).toBeNull()
  expect(readSender('hello')).toBeNull()
})
