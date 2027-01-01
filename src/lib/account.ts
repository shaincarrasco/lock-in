import { useSyncExternalStore } from 'react'
import { setKey } from './foodphoto.ts'
import { waits } from './gate.ts'
import { merge, sameAs, seen, type Seen } from './merge.ts'
import { turnOff } from './reminders.ts'
import { emptyState, readState, type State } from './schema.ts'
import { forgetParked, getState, onChange, replaceState, setState } from './store.ts'
import { pack, unpack } from './transfer.ts'

/**
 * An account keeps a copy of the log online so any device can open it. The phone stays in charge: everything is
 * saved here first, works with no signal, and catches up later.
 */
const URL = 'https://br-old-paper-bouudjjk-nag.compute.c-11.us-east-2.aws.neon.tech/account/'
const KEY = 'lock-in-account'

type Account = { phone: string; token: string; version: number; base: Seen; out?: boolean; told?: string; toldAt?: number }
export type Sync = 'saved' | 'saving' | 'offline' | 'old'
type View = { phone: string; out: boolean; sync: Sync } | null

function read(): Account | null {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Account | null
    return a?.token && a.phone ? a : null
  } catch {
    return null
  }
}
export const hasAccount = (): boolean => read() !== null
let sync: Sync = 'saved'
let view: View = null
const listeners = new Set<() => void>()
function look() {
  const a = read()
  const next: View = a && { phone: a.phone, out: !!a.out, sync }
  if (JSON.stringify(next) === JSON.stringify(view)) return
  view = next
  listeners.forEach((l) => l())
}
const tell = (s: Sync) => {
  sync = s
  look()
}
function write(a: Account | null) {
  if (a) localStorage.setItem(KEY, JSON.stringify(a))
  else localStorage.removeItem(KEY)
  look()
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export const useAccount = (): View => useSyncExternalStore(subscribe, () => view)

class Refused extends Error {
  code: string
  body: { until?: number; version?: number; data?: string }
  constructor(code: string, body: Refused['body']) {
    super(code)
    this.code = code
    this.body = body
  }
}
type Answer = { key?: string; on?: boolean; token?: string; recovery?: string; version?: number; data?: string }
async function call(name: string, body: object = {}, token = ''): Promise<Answer> {
  const r = await fetch(URL + name, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  })
  const answer = (await r.json()) as Answer & { error?: string }
  if (!r.ok) throw new Refused(answer.error ?? 'broken', answer as Refused['body'])
  return answer
}

/** What to tell someone when it did not work. */
export function why(e: unknown): string {
  if (!(e instanceof Refused)) return 'No signal right now. Try again when you are online.'
  if (e.code === 'wait') {
    const min = Math.max(1, Math.ceil(((e.body.until ?? 0) - Date.now()) / 60_000))
    return `Too many wrong tries. Try again in ${min} ${min === 1 ? 'minute' : 'minutes'}, or use your recovery code.`
  }
  return (
    {
      'no-match': 'That does not match. Check it and try again.',
      closed: 'Too many wrong tries, so this PIN is locked. Use your recovery code to set a new one.',
      taken: 'That number already has an account. Log in instead.',
      'weak-pin': 'That PIN is one of the first people guess. Pick another.',
      'slow-down': 'Too many tries from here. Try again in an hour.',
      'too-big': 'Your log is too big to save online.',
      full: 'No room for new accounts right now. Everything still saves on this phone.',
      'signed-out': 'You were logged out. Log in again.',
    }[e.code] ?? 'That did not work. Try again in a minute.'
  )
}
export const isTaken = (e: unknown): boolean => e instanceof Refused && e.code === 'taken'

/** What travels. This phone's reminder settings and backup date stay here. */
const outgoing = (s: State) => pack({ ...s, welcomed: true, nag: emptyState().nag, backedUpAt: null })
class TooNew extends Error {}
async function incoming(data: string): Promise<State> {
  const { state, damaged } = readState(await unpack(data))
  // Saving over something this version cannot read would lose it.
  if (damaged) throw new TooNew()
  return state
}

/** Makes the account from what is on this phone. Returns the recovery code, which is never shown again. */
export async function join(phone: string, pin: string): Promise<string> {
  const now = getState()
  const { token, recovery, version } = await call('join', { phone, pin, data: await outgoing(now) })
  write({ phone, token: token!, version: version!, base: seen(now) })
  tell('saved')
  return recovery!
}
async function enter(phone: string, a: Answer, welcomed: boolean) {
  const there = await incoming(a.data!)
  const old = read()
  const again = old?.phone === phone
  // Anything already on this phone is kept and added. An untouched phone has nothing to add.
  const next = merge(getState(), there, again ? old.base : seen(emptyState()), again ? 'here' : 'there')
  replaceState({ ...next, welcomed })
  write({ phone, token: a.token!, version: a.version!, base: seen(there) })
  void syncNow()
}
export const login = async (phone: string, pin: string): Promise<void> => enter(phone, await call('login', { phone, pin }), true)
/** Returns the new recovery code. The old one stops working. */
export async function reset(phone: string, recovery: string, pin: string): Promise<string> {
  const a = await call('reset', { phone, recovery, pin })
  // The walk-through stays up until the new code has been seen.
  await enter(phone, a, getState().welcomed)
  return a.recovery!
}
export const changePin = async (pin: string): Promise<void> => void (await call('pin', { pin }, read()?.token))
export const newRecovery = async (): Promise<string> => (await call('recovery', {}, read()?.token)).recovery!

/** The link an iPhone asks before it lets Instagram or TikTok stay open. It answers "wait" or "open", nothing else. */
export const gateLink = (key: string): string => `${URL.replace('/account/', '/gate/')}${key}`
/** Turns the wait on, or gives it a new link. The old link stops working. */
export async function openGate(): Promise<void> {
  const s = { ...getState(), gate: { key: '' } }
  const { key } = await call('gate', { waits: waits(s, Date.now(), true), fresh: true }, read()?.token)
  setState(() => ({ gate: { key: key! } }))
}
export async function closeGate(): Promise<void> {
  await call('gate', { off: true }, read()?.token)
  setState(() => ({ gate: null }))
}
/** Keeps the answer right. Only after a sync, so a device with old news never locks one that is done. */
async function tellGate(a: Account) {
  const s = getState()
  if (!s.gate) return
  const list = JSON.stringify(waits(s, Date.now(), true))
  if (a.told === list && Date.now() - (a.toldAt ?? 0) < 3_600_000) return
  await call('gate', { waits: JSON.parse(list) as unknown }, a.token)
  const now = read()
  if (now?.token === a.token) write({ ...now, told: list, toldAt: Date.now() })
}

/** True once the server has the answer that fits this phone's log. */
export const gateKnows = (): boolean => read()?.told === JSON.stringify(waits(getState(), Date.now(), !!getState().gate))

/** Clears this phone. The account keeps everything that was synced. */
function clear() {
  if (getState().nag.on) void turnOff()
  write(null)
  replaceState(emptyState())
  setKey('')
  forgetParked()
}
/** False when something here has not been saved online yet. `anyway` logs out regardless. */
export async function logout(anyway = false): Promise<boolean> {
  await syncNow()
  return inLine(async () => {
    const a = read()
    if (a && !anyway && (a.out || !sameAs(getState(), a.base))) return false
    if (a) {
      // This phone can no longer say when a workout is done, so nothing should wait for it.
      if (getState().gate) await call('gate', { waits: [] }, a.token).catch(() => {})
      await call('logout', {}, a.token).catch(() => {})
    }
    clear()
    return true
  })
}
/** Removes the account and everything in it, then this phone's copy. Without an account it only clears the phone. */
export const eraseAll = (): Promise<void> =>
  inLine(async () => {
    const a = read()
    if (a) await call('delete', {}, a.token)
    clear()
  })

async function push(a: Account): Promise<Account> {
  for (let tries = 0; tries < 4; tries++) {
    const now = getState()
    if (sameAs(now, a.base)) return a
    try {
      const { version } = await call('save', { data: await outgoing(now), base: a.version }, a.token)
      a = { ...a, version: version!, base: seen(now) }
      write(a)
    } catch (e) {
      if (!(e instanceof Refused) || e.code !== 'newer') throw e
      a = await take(a, e.body.version!, e.body.data!)
    }
  }
  return a
}
async function take(a: Account, version: number, data: string): Promise<Account> {
  const there = await incoming(data)
  // Read again here, after the wait: something may have been logged in the meantime.
  const here = getState()
  const next = merge(here, there, a.base)
  const after = { ...a, version, base: seen(there) }
  if (!sameAs(here, seen(next))) replaceState(next)
  write(after)
  return after
}

async function round(pull: boolean) {
  let a = read()
  if (!a || a.out) return
  if (!pull && sameAs(getState(), a.base)) return
  tell('saving')
  try {
    if (pull) {
      const r = await call('load', { have: a.version }, a.token)
      if (r.data) a = await take(a, r.version!, r.data)
    }
    await push(a)
    await tellGate(a)
    tell('saved')
  } catch (e) {
    const now = read()
    if (e instanceof Refused && e.code === 'signed-out' && now?.token === a.token) write({ ...now, out: true })
    tell(e instanceof TooNew ? 'old' : 'offline')
  }
}
/** One at a time, also across tabs, so two copies never race each other. */
let line: Promise<unknown> = Promise.resolve()
function inLine<T>(f: () => Promise<T>): Promise<T> {
  const run = line.then(() => (navigator.locks ? (navigator.locks.request(KEY, f) as Promise<T>) : f()))
  line = run.catch(() => {})
  return run
}
export const syncNow = (pull = true): Promise<void> => inLine(() => round(pull))

export function startSync(): void {
  look()
  let timer: ReturnType<typeof setTimeout>
  const soon = (ms: number, pull: boolean) => {
    clearTimeout(timer)
    if (read()) timer = setTimeout(() => void syncNow(pull), ms)
  }
  onChange(() => soon(2500, false))
  document.addEventListener('visibilitychange', () => soon(0, document.visibilityState === 'visible'))
  window.addEventListener('online', () => soon(500, true))
  window.addEventListener('storage', (e) => e.key === KEY && look())
  setInterval(() => sync === 'offline' && navigator.onLine && soon(0, true), 60_000)
  soon(0, true)
}
