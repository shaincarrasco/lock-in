import { PGlite } from '@electric-sql/pglite'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { beforeAll, beforeEach, expect, it } from 'vitest'
import { accounts, weakPin } from '../../sender/accounts.mjs'

const db = new PGlite()
const env = { PEPPER: randomBytes(32).toString('base64'), DATA_KEY: randomBytes(32).toString('base64') }
const query = async (sql: string, args: unknown[] = []) => (await db.query(sql, args)).rows
/** Like the live database code: bytes only come back as bytes in a column called data. */
const live = async (sql: string, args: unknown[] = []) =>
  (await query(sql, args)).map((row) =>
    Object.fromEntries(
      Object.entries(row as object).map(([k, v]) => [
        k,
        v instanceof Uint8Array && k !== 'data' ? `\\x${Buffer.from(v).toString('hex')}` : v,
      ]),
    ),
  )
const handle = accounts({ query: live, env })
let ip = 0
const call = (name: string, body: unknown = {}, token = '', from = `ip${ip++}`) => handle(name, body, { token, ip: from })
const PHONE = '+13125550142'
const join = (phone = PHONE, pin = '8305', data = 'lockin1.one') => call('join', { phone, pin, data })

beforeAll(async () => void (await db.exec(readFileSync('sender/schema.sql', 'utf8'))))
beforeEach(async () => void (await db.exec('truncate account, session, attempt, gate cascade')))

it('joins, logs in elsewhere and gets the same data', async () => {
  const a = await join()
  expect(a.status).toBe(200)
  expect(a.body.recovery).toMatch(/^(\w{4}-){3}\w{4}$/)
  const b = await call('login', { phone: PHONE, pin: '8305' })
  expect(b.body).toMatchObject({ version: 1, data: 'lockin1.one' })
  expect(b.body.token).not.toBe(a.body.token)
})
it('stores nothing anyone could read', async () => {
  const { body } = await join(PHONE, '8305', 'lockin1.weight-and-food')
  const all = JSON.stringify([
    await query("select phone, pin, recovery, encode(data, 'escape') as data from account"),
    await query('select * from session'),
  ])
  for (const secret of ['3125550142', '8305', 'weight-and-food', body.recovery, body.recovery.replaceAll('-', ''), body.token])
    expect(all).not.toContain(secret)
})
it('does not hand over an account to someone who joins with the same number', async () => {
  await join()
  expect(await join(PHONE, '9174')).toEqual({ status: 409, body: { error: 'taken' } })
})
it('waits after five wrong tries and closes after ten, even for the right PIN', async () => {
  await join()
  const wrong = () => call('login', { phone: PHONE, pin: '9174' })
  for (let i = 0; i < 4; i++) expect((await wrong()).status).toBe(401)
  expect((await wrong()).body.error).toBe('wait')
  expect((await call('login', { phone: PHONE, pin: '8305' })).body.error).toBe('wait')
  await query(`update account set locked_until = now() - interval '1 second'`)
  for (let i = 0; i < 4; i++) expect((await wrong()).status).toBe(401)
  expect((await wrong()).body.error).toBe('closed')
  await query(`update account set locked_until = now() - interval '1 day'`)
  expect((await call('login', { phone: PHONE, pin: '8305' })).body.error).toBe('closed')
})
it('counts tries that arrive all at once', async () => {
  await join()
  const pins = Array.from({ length: 40 }, (_, i) => String(3100 + i * 7))
  const all = await Promise.all(pins.map((pin) => call('login', { phone: PHONE, pin })))
  expect(all.filter((r) => r.status === 401).length).toBe(4)
  expect((await query('select fails from account'))[0]).toEqual({ fails: 5 })
})
it('starts the count over after the right PIN', async () => {
  await join()
  for (let i = 0; i < 3; i++) await call('login', { phone: PHONE, pin: '9174' })
  expect((await call('login', { phone: PHONE, pin: '8305' })).status).toBe(200)
  expect((await query('select fails from account'))[0]).toEqual({ fails: 0 })
})
it('resets only with the recovery code, once, and signs everyone else out', async () => {
  const a = (await join()).body
  expect((await call('reset', { phone: PHONE, pin: '9174' })).status).toBe(401)
  expect((await call('reset', { phone: PHONE, recovery: 'AAAA-BBBB-CCCC-DDDD', pin: '9174' })).status).toBe(401)
  await query('update account set fails = 10')
  const r = await call('reset', { phone: PHONE, recovery: a.recovery.toLowerCase().replaceAll('-', ' '), pin: '9174' })
  expect(r.body).toMatchObject({ data: 'lockin1.one' })
  expect((await call('load', {}, a.token)).status).toBe(401)
  expect((await call('reset', { phone: PHONE, recovery: a.recovery, pin: '6028' })).status).toBe(401)
  expect((await call('login', { phone: PHONE, pin: '8305' })).status).toBe(401)
  expect((await call('login', { phone: PHONE, pin: '9174' })).status).toBe(200)
})
it('never lets one phone write over another', async () => {
  const a = (await join()).body.token
  const b = (await call('login', { phone: PHONE, pin: '8305' })).body.token
  expect((await call('save', { data: 'lockin1.two', base: 1 }, a)).body).toEqual({ version: 2 })
  const late = await call('save', { data: 'lockin1.three', base: 1 }, b)
  expect(late).toEqual({ status: 409, body: { error: 'newer', version: 2, data: 'lockin1.two' } })
  expect((await call('load', { have: 2 }, b)).body).toEqual({ version: 2 })
  expect((await call('load', { have: 1 }, b)).body.data).toBe('lockin1.two')
})
it('keeps people apart', async () => {
  const a = (await join()).body.token
  const b = (await join('+447700900123', '6028', 'lockin1.other')).body.token
  await call('save', { data: 'lockin1.mine', base: 1 }, a)
  expect((await call('load', {}, b)).body.data).toBe('lockin1.other')
  await call('delete', {}, a)
  expect((await call('load', {}, a)).status).toBe(401)
  expect((await call('load', {}, b)).status).toBe(200)
  expect(await query('select count(*)::int as n from session')).toEqual([{ n: 1 }])
})
it('needs a session for everything that touches an account', async () => {
  for (const name of ['save', 'load', 'pin', 'recovery', 'delete'])
    for (const token of ['', 'guess', 'null'])
      expect((await call(name, { data: 'lockin1.x', base: 1, pin: '8305' }, token)).status, name).toBe(401)
})
it('a signed-in phone can set a new PIN, which signs the others out', async () => {
  const a = (await join()).body.token
  const b = (await call('login', { phone: PHONE, pin: '8305' })).body.token
  expect((await call('pin', { pin: '9174' }, a)).status).toBe(200)
  expect((await call('load', {}, b)).status).toBe(401)
  expect((await call('load', {}, a)).status).toBe(200)
})
it('slows one address down across many numbers', async () => {
  let last = 0
  for (let i = 0; i < 31; i++) last = (await call('login', { phone: `+1312555${1000 + i}`, pin: '8305' }, '', 'same')).status
  expect(last).toBe(429)
})
it('refuses the PINs people try first, and anything malformed', async () => {
  for (const p of ['1234', '0000', '1212', '1122', '4321', '9876', '1998', '2026', '2580']) expect(weakPin(p), p).toBe(true)
  for (const p of ['8305', '9174', '6028']) expect(weakPin(p), p).toBe(false)
  expect((await join(PHONE, '1234')).body.error).toBe('weak-pin')
  for (const body of [
    {},
    { phone: "' or 1=1", pin: '8305', data: 'lockin1.' },
    { phone: PHONE, pin: ['8305'], data: 'lockin1.' },
    { phone: PHONE, pin: '8305', data: 5 },
  ])
    expect((await call('join', body)).status).toBe(400)
  for (const name of ['constructor', '__proto__', 'nope']) expect((await call(name)).status).toBe(404)
  expect((await handle('join', null, { token: '', ip: 'x' })).status).toBe(404)
})

const HOUR = 3_600_000
const waitNow = () => [[Date.now() - HOUR, Date.now() + HOUR]]
it('the wait link says one word, and only while there is something to wait for', async () => {
  const { body } = await join()
  expect((await call('gate', { waits: waitNow() }, body.token)).body.on).toBe(false)
  const { key } = (await call('gate', { waits: waitNow(), fresh: true }, body.token)).body
  expect(key).toMatch(/^[\w-]{32}$/)
  expect(await call('ask', { key })).toEqual({ status: 200, body: { now: 'wait' } })
  await call('gate', { waits: [[Date.now() + HOUR, Date.now() + 2 * HOUR]] }, body.token)
  expect((await call('ask', { key })).body).toEqual({ now: 'open' })
  await call('gate', { waits: waitNow() }, body.token)
  expect((await call('ask', { key })).body).toEqual({ now: 'wait' })
})
it('a new wait link kills the old one, and off or a deleted account opens everything', async () => {
  const { body } = await join()
  const make = async () => (await call('gate', { waits: waitNow(), fresh: true }, body.token)).body.key!
  const old = await make()
  const key = await make()
  expect((await call('ask', { key: old })).body.now).toBe('open')
  expect((await call('ask', { key })).body.now).toBe('wait')
  await call('gate', { off: true }, body.token)
  expect((await call('ask', { key })).body.now).toBe('open')
  const last = await make()
  await call('delete', {}, body.token)
  expect((await call('ask', { key: last })).body.now).toBe('open')
  expect(await query('select * from gate')).toEqual([])
})
it('nobody can change the wait without being signed in, or with nonsense', async () => {
  const { body } = await join()
  expect((await call('gate', { waits: [], fresh: true })).status).toBe(401)
  expect((await call('gate', { off: true }, 'x'.repeat(43))).status).toBe(401)
  for (const waits of [null, 'x', [[1]], [[2, 1]], [['1', '2']], [[0, 9e12]], Array.from({ length: 9 }, () => [1, 2])])
    expect((await call('gate', { waits, fresh: true }, body.token)).status).toBe(400)
  for (const key of [null, '', {}, "' or 1=1 --", 'a'.repeat(32)]) expect((await call('ask', { key })).body).toEqual({ now: 'open' })
})
it('the wait link is not stored readable', async () => {
  const { body } = await join()
  const { key } = (await call('gate', { waits: [[1_111_111, 2_222_222]], fresh: true }, body.token)).body
  const all = JSON.stringify(await query("select key, encode(waits, 'escape') as w from gate"))
  expect(all).not.toContain(key)
  expect(all).not.toContain('1111111')
})
