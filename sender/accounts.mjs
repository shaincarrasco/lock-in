// Accounts: a phone number and a 4-digit PIN.
//
// Four digits are easy to guess, so the server never lets anyone guess for long. A try is counted before it is
// checked, in one statement, so many at once cannot slip past. Five wrong tries wait 15 minutes. Ten in a row
// close the PIN until the recovery code, or a phone that is still signed in, sets a new one. Knowing the number
// alone never opens or resets anything.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const slow = promisify(scrypt)
const sha = (x) => createHash('sha256').update(x).digest('hex')
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

export const WAIT_AT = 5
export const CLOSE_AT = 10
const MAX_DATA = 2_000_000
const LIMITS = { login: 30, join: 10, ask: 1000, everyone: 2000, accounts: 1000 }

class Stop extends Error {
  constructor(status, code, more = {}) {
    super(code)
    this.status = status
    this.body = { error: code, ...more }
  }
}

export const cleanPhone = (x) => (typeof x === 'string' && /^\+[1-9]\d{7,14}$/.test(x) ? x : null)
/** The PINs people try first: repeats, pairs, runs, years, the middle column. */
export function weakPin(pin) {
  const d = [...pin].map(Number)
  const step = d[1] - d[0]
  return (
    /^(\d)\1{3}$|^(\d\d)\2$|^(\d)\3(\d)\4$/.test(pin) ||
    (Math.abs(step) === 1 && d.every((n, i) => !i || n - d[i - 1] === step)) ||
    /^(19|20)\d\d$/.test(pin) ||
    ['2580', '0852', '1004', '5683', '1342', '0007', '1230', '4321', '7890', '0987'].includes(pin)
  )
}
const goodPin = (x) => {
  if (typeof x !== 'string' || !/^\d{4}$/.test(x)) throw new Stop(400, 'bad-pin')
  if (weakPin(x)) throw new Stop(400, 'weak-pin')
  return x
}

const LETTERS = '23456789ABCDEFGHJKMNPQRSTVWXYZ'
/** 16 characters, about 78 bits. Nobody guesses it. */
function newRecovery() {
  let out = ''
  while (out.length < 16) for (const b of randomBytes(16)) if (b < 240 && out.length < 16) out += LETTERS[b % 30]
  return out.match(/.{4}/g).join('-')
}
const cleanRecovery = (x) =>
  typeof x === 'string'
    ? x
        .toUpperCase()
        .replace(/[^0-9A-Z]/g, '')
        .slice(0, 40)
    : ''

const goodWaits = (x) =>
  Array.isArray(x) &&
  x.length <= 8 &&
  x.every((w) => Array.isArray(w) && w.length === 2 && w.every(Number.isSafeInteger) && w[0] < w[1] && w[1] - w[0] <= 90_000_000)

export function accounts({ query, env, clock = Date.now }) {
  const pepper = Buffer.from(env.PEPPER, 'base64')
  const dataKey = Buffer.from(env.DATA_KEY, 'base64')
  if (pepper.length !== 32 || dataKey.length !== 32) throw new Error('PEPPER and DATA_KEY must be 32 bytes')
  const keyed = (what, x) => createHmac('sha256', pepper).update(`${what}:${x}`).digest('hex')

  const seal = async (x) => {
    const salt = randomBytes(16)
    return `${salt.toString('hex')}.${(await slow(keyed('secret', x), salt, 32)).toString('hex')}`
  }
  const opens = async (x, kept) => {
    const [salt, key] = kept.split('.')
    return same((await slow(keyed('secret', x), Buffer.from(salt, 'hex'), 32)).toString('hex'), key)
  }
  /** The account id is tied in, so one person's row cannot be swapped for another's. */
  const lock = (id, text) => {
    const iv = randomBytes(12)
    const c = createCipheriv('aes-256-gcm', dataKey, iv).setAAD(Buffer.from(id))
    return Buffer.concat([iv, c.update(text, 'utf8'), c.final(), c.getAuthTag()])
  }
  const unlock = (id, raw) => {
    const b = Buffer.from(raw)
    const d = createDecipheriv('aes-256-gcm', dataKey, b.subarray(0, 12)).setAAD(Buffer.from(id))
    d.setAuthTag(b.subarray(-16))
    return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString('utf8')
  }
  const goodData = (x) => {
    if (typeof x !== 'string' || !x.startsWith('lockin1.')) throw new Stop(400, 'bad-data')
    if (x.length > MAX_DATA) throw new Stop(413, 'too-big')
    return x
  }

  const count = async (what, max) => {
    const [row] = await query(
      `insert into attempt (what, hour, n) values ($1, date_trunc('hour', now()), 1)
       on conflict (what, hour) do update set n = attempt.n + 1 returning n`,
      [what],
    )
    if (row.n > max) throw new Stop(429, 'slow-down')
    if (row.n === 1) await query(`delete from attempt where hour < now() - interval '2 hours'`)
  }
  const guard = async (what, ip) => {
    await count(`${what}:${keyed('ip', ip)}`, LIMITS[what])
    await count(`all:${what}`, LIMITS.everyone)
  }

  const open = async (id) => {
    const token = randomBytes(32).toString('base64url')
    await query('insert into session (token, account) values ($1, $2)', [sha(token), id])
    return token
  }
  const who = async (token) => {
    if (!token) throw new Stop(401, 'signed-out')
    const [s] = await query(
      `update session set seen_at = now() where token = $1 and seen_at > now() - interval '180 days' returning account`,
      [sha(token)],
    )
    if (!s) throw new Stop(401, 'signed-out')
    return s.account
  }

  const routes = {
    async join({ phone, pin, data }, { ip }) {
      const number = cleanPhone(phone)
      if (!number) throw new Stop(400, 'bad-phone')
      goodPin(pin)
      goodData(data)
      await guard('join', ip)
      const [{ n }] = await query('select count(*)::int as n from account')
      if (n >= LIMITS.accounts) throw new Stop(503, 'full')
      const recovery = newRecovery()
      const id = crypto.randomUUID()
      const made = await query(
        `insert into account (id, phone, pin, recovery, data) values ($1, $2, $3, $4, $5) on conflict (phone) do nothing returning id`,
        [id, keyed('phone', number), await seal(`pin:${pin}`), await seal(`code:${cleanRecovery(recovery)}`), lock(id, data)],
      )
      if (!made.length) throw new Stop(409, 'taken')
      return { token: await open(id), recovery, version: 1 }
    },

    async login({ phone, pin }, { ip }) {
      const number = cleanPhone(phone)
      if (!number || typeof pin !== 'string' || !/^\d{4}$/.test(pin)) throw new Stop(400, 'bad-phone')
      await guard('login', ip)
      const key = keyed('phone', number)
      // Count first, check second. Rows that are waiting or closed do not match, so no PIN is looked at.
      const [a] = await query(
        `update account set fails = fails + 1,
           locked_until = case when fails + 1 = $2 then now() + interval '15 minutes' else locked_until end
         where phone = $1 and fails < $3 and (locked_until is null or locked_until < now())
         returning id, pin, fails, data, version`,
        [key, WAIT_AT, CLOSE_AT],
      )
      if (!a) {
        const [b] = await query('select fails, extract(epoch from locked_until)::float8 * 1000 as until from account where phone = $1', [
          key,
        ])
        if (!b) {
          await seal('pin:0000') // Takes as long as a real check.
          throw new Stop(401, 'no-match')
        }
        if (b.fails >= CLOSE_AT) throw new Stop(423, 'closed')
        throw new Stop(423, 'wait', { until: Math.round(Number(b.until)) })
      }
      if (!(await opens(`pin:${pin}`, a.pin))) {
        if (a.fails >= CLOSE_AT) throw new Stop(423, 'closed')
        if (a.fails === WAIT_AT) throw new Stop(423, 'wait', { until: Date.now() + 900_000 })
        throw new Stop(401, 'no-match')
      }
      // Never reopen an account that other wrong tries closed in the meantime.
      await query('update account set fails = 0, locked_until = null where id = $1 and fails < $2', [a.id, CLOSE_AT])
      return { token: await open(a.id), version: Number(a.version), data: unlock(a.id, a.data) }
    },

    /** Forgot the PIN: the recovery code sets a new one, signs every other phone out, and is replaced. */
    async reset({ phone, recovery, pin }, { ip }) {
      const number = cleanPhone(phone)
      if (!number) throw new Stop(400, 'bad-phone')
      goodPin(pin)
      await guard('login', ip)
      const [a] = await query('select id, recovery, data, version from account where phone = $1', [keyed('phone', number)])
      if (!(await opens(`code:${cleanRecovery(recovery)}`, a?.recovery ?? (await seal('nobody')))) || !a) throw new Stop(401, 'no-match')
      const next = newRecovery()
      const used = await query(
        `update account set pin = $2, recovery = $3, fails = 0, locked_until = null where id = $1 and recovery = $4 returning id`,
        [a.id, await seal(`pin:${pin}`), await seal(`code:${cleanRecovery(next)}`), a.recovery],
      )
      if (!used.length) throw new Stop(401, 'no-match')
      await query('delete from session where account = $1', [a.id])
      return { token: await open(a.id), recovery: next, version: Number(a.version), data: unlock(a.id, a.data) }
    },

    /** Saves only on top of the version this phone last saw. Otherwise it gets the newer one to merge first. */
    async save({ data, base }, { token }) {
      const id = await who(token)
      goodData(data)
      if (!Number.isSafeInteger(base)) throw new Stop(400, 'bad-data')
      const [a] = await query(
        'update account set data = $2, version = version + 1, updated_at = now() where id = $1 and version = $3 returning version',
        [id, lock(id, data), base],
      )
      if (a) return { version: Number(a.version) }
      const [b] = await query('select data, version from account where id = $1', [id])
      throw new Stop(409, 'newer', { version: Number(b.version), data: unlock(id, b.data) })
    },
    async load({ have }, { token }) {
      const id = await who(token)
      const [a] = await query('select version, case when version <> $2 then data end as data from account where id = $1', [
        id,
        Number.isSafeInteger(have) ? have : 0,
      ])
      return { version: Number(a.version), ...(a.data && { data: unlock(id, a.data) }) }
    },

    /** From a phone that is signed in. Signs the others out. */
    async pin({ pin }, { token }) {
      const id = await who(token)
      goodPin(pin)
      await query('update account set pin = $2, fails = 0, locked_until = null where id = $1', [id, await seal(`pin:${pin}`)])
      await query('delete from session where account = $1 and token <> $2', [id, sha(token)])
      return {}
    },
    async recovery(_, { token }) {
      const id = await who(token)
      const recovery = newRecovery()
      await query('update account set recovery = $2 where id = $1', [id, await seal(`code:${cleanRecovery(recovery)}`)])
      return { recovery }
    },
    /**
     * The apps that wait for a workout. `waits` is a week of times at most. `fresh` makes a new link, and the old one
     * stops working. `off` removes it.
     */
    async gate({ waits, fresh, off }, { token }) {
      const id = await who(token)
      if (off) {
        await query('delete from gate where account = $1', [id])
        return {}
      }
      if (!goodWaits(waits)) throw new Stop(400, 'bad-data')
      const kept = lock(id, JSON.stringify(waits))
      if (!fresh) {
        const [on] = await query('update gate set waits = $2 where account = $1 returning account', [id, kept])
        return { on: !!on }
      }
      const key = randomBytes(24).toString('base64url')
      await query(
        `insert into gate (account, key, waits) values ($1, $2, $3)
         on conflict (account) do update set key = excluded.key, waits = excluded.waits`,
        [id, sha(key), kept],
      )
      return { on: true, key }
    },
    /** The only thing the link says: wait, or open. A link that is wrong or old says open, so nobody is stuck. */
    async ask({ key }, { ip }) {
      if (typeof key !== 'string' || !/^[\w-]{32}$/.test(key)) return { now: 'open' }
      await count(`ask:${keyed('ip', ip)}`, LIMITS.ask)
      // Named data, because that is the column the database code turns back into bytes.
      const [g] = await query('select account, waits as data from gate where key = $1', [sha(key)])
      const now = clock()
      return { now: g && JSON.parse(unlock(g.account, g.data)).some(([from, to]) => from <= now && now < to) ? 'wait' : 'open' }
    },
    async logout(_, { token }) {
      await query('delete from session where token = $1', [sha(token)])
      return {}
    },
    async delete(_, { token }) {
      await query('delete from account where id = $1', [await who(token)])
      return {}
    },
  }

  /** `name` is the last part of the address. Resolves to a status and a body, and never says why something broke. */
  return async function handle(name, body, from) {
    try {
      if (!Object.hasOwn(routes, name) || typeof body !== 'object' || body === null) throw new Stop(404, 'unknown')
      return { status: 200, body: await routes[name](body, from) }
    } catch (e) {
      if (e instanceof Stop) return { status: e.status, body: e.body }
      // oxlint-disable-next-line no-console -- the only way to see what happened
      console.error(`account ${name}: ${e.code ?? ''} ${e.message}`)
      return { status: 500, body: { error: 'broken' } }
    }
  }
}
