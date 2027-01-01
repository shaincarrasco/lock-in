import { useSyncExternalStore } from 'react'
import { toDay } from './dates.ts'
import { missing, planNags, thin, type Nag } from './nags.ts'
import { inApp, tell as ask } from './native.ts'
import type { State } from './schema.ts'
import { getState, onChange, setState } from './store.ts'
import { fromB64, seal } from './webpush.ts'

/**
 * The phone works out its own reminders and hands the sender a list of times with sealed messages.
 * The code that lets this phone use the sender stays on this phone and out of backups.
 */
const KEY = 'lock-in-reminders'
export type Sender = { url: string; secret: string; key: string }
export type Status = { state: 'off' | 'sending' | 'on' | 'failed'; next?: number; why?: string }

let status: Status = { state: 'off' }
const listeners = new Set<() => void>()
const tell = (s: Status) => {
  status = s
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export const useReminders = (): Status => useSyncExternalStore(subscribe, () => status)

/** Reads a private reminder code: the sender's address, its password and its public key. */
export function readSender(code: string): Sender | null {
  try {
    const [url, secret, key] = new TextDecoder().decode(fromB64(code.trim().replace(/^.*#remind=/s, ''))).split(' ')
    const u = new URL(url!)
    if (u.protocol !== 'https:' || !u.hostname.endsWith('.neon.tech') || !secret || fromB64(key!).length !== 65) return null
    return { url: u.href, secret, key: key! }
  } catch {
    return null
  }
}
export function getSender(): Sender | null {
  try {
    return readSender(localStorage.getItem(KEY) ?? '')
  } catch {
    return null
  }
}
export const saveSender = (code: string): void => localStorage.setItem(KEY, code.trim())
export const forgetSender = (): void => localStorage.removeItem(KEY)

/** The iPhone app sends its own, with no sender and no code. Everywhere else they come through the sender. */
export const canPush = (): boolean => !inApp && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const message = (n: Pick<Nag, 'title' | 'body' | 'count'>) =>
  JSON.stringify({
    web_push: 8030,
    notification: { title: n.title, body: n.body, navigate: `${location.origin}${location.pathname}#/today`, app_badge: String(n.count) },
  })

/** The same words are sealed once and pointed to by every time they are due. */
export async function pack(
  nags: Nag[],
  phone: { p256dh: string; auth: string },
): Promise<{ messages: string[]; times: [number, number][] }> {
  const index = new Map<string, number>()
  const times = nags.map((n): [number, number] => {
    const m = message(n)
    if (!index.has(m)) index.set(m, index.size)
    return [Math.round(n.at / 60_000), index.get(m)!]
  })
  return { messages: await Promise.all([...index.keys()].map((m) => seal(m, phone))), times }
}

const subscription = async (): Promise<PushSubscription | null> => (await navigator.serviceWorker.ready).pushManager.getSubscription()

async function call(method: 'PUT' | 'DELETE', body?: unknown): Promise<void> {
  const sender = getSender()
  if (!sender) throw new Error('no sender')
  const text = body === undefined ? null : JSON.stringify(body)
  const r = await fetch(sender.url, {
    method,
    headers: { authorization: `Bearer ${sender.secret}`, 'content-type': 'application/json' },
    body: text,
    // Finishes even when the app is closed right after logging. Browsers cap these at 64 KB.
    keepalive: (text?.length ?? 0) < 60_000,
    signal: AbortSignal.timeout(15_000),
  })
  if (!r.ok) throw new Error(`sender ${r.status}`)
}

let run = 0
let sent = ''
async function sendHere(): Promise<void> {
  const nags = getState().nag.on ? planNags(getState(), Date.now()) : []
  const { notify } = await ask('nags', { list: thin(nags) })
  if (!getState().nag.on) return tell({ state: 'off' })
  if (notify !== 'yes') return tell({ state: 'failed', why: 'Notifications are blocked. Allow them for Lock in your phone settings.' })
  tell({ state: 'on', ...(nags[0] && { next: nags[0].at }) })
}
/** Gives the sender the new plan. Only the latest call counts. */
async function send(test = false): Promise<void> {
  if (inApp) return sendHere()
  const mine = ++run
  if (!getState().nag.on || !getSender() || !canPush()) return
  const nags = planNags(getState(), Date.now())
  const same = JSON.stringify(nags.map((n) => [n.at, n.body]))
  if (same === sent && !test) return
  tell({ ...status, state: 'sending' })
  try {
    const sub = await subscription()
    if (!sub) return tell({ state: 'failed', why: 'This phone stopped allowing reminders. Turn them off and on again.' })
    const { p256dh, auth } = sub.toJSON().keys as { p256dh: string; auth: string }
    const plan = await pack(nags, { p256dh, auth })
    const hello = test
      ? await seal(message({ title: 'Reminders are on', body: 'They repeat until you log it.', count: 0 }), { p256dh, auth })
      : undefined
    if (mine !== run) return
    await call('PUT', { endpoint: sub.endpoint, ...plan, ...(hello && { now: hello }) })
    if (mine !== run) return
    sent = same
    tell({ state: 'on', ...(nags[0] && { next: nags[0].at }) })
  } catch {
    if (mine === run)
      tell({ state: 'failed', why: 'The sender could not be reached. It tries again when you log something or open the app.' })
  }
}

/** Must run straight from a tap, or iPhone will not ask for permission. */
export async function turnOn(): Promise<string | null> {
  if (inApp) {
    if ((await ask('notify')).notify !== 'yes')
      return 'Notifications are blocked. Allow them for Lock in your phone settings, then try again.'
    setState((s) => ({ nag: { ...s.nag, on: true } }))
    await send()
    return null
  }
  const sender = getSender()
  if (!sender || !canPush()) return 'Open Lock from its Home Screen icon to turn these on.'
  if ((await Notification.requestPermission()) !== 'granted')
    return 'Notifications are blocked. Allow them for Lock in your phone settings, then try again.'
  try {
    const { pushManager } = await navigator.serviceWorker.ready
    await (await pushManager.getSubscription())?.unsubscribe()
    await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64(sender.key) })
  } catch {
    return 'This phone would not set up notifications. Try again in a minute.'
  }
  setState((s) => ({ nag: { ...s.nag, on: true } }))
  await send(true)
  return status.state === 'failed' ? (status.why ?? null) : null
}
export async function turnOff(): Promise<void> {
  setState((s) => ({ nag: { ...s.nag, on: false } }))
  run++
  sent = ''
  tell({ state: 'off' })
  if (inApp) return sendHere()
  // Without a subscription nothing can arrive, even if the sender cannot be told right now.
  const sub = canPush() ? await subscription() : null
  await Promise.allSettled([sub?.unsubscribe(), call('DELETE')])
}

const count = (s: State) => {
  const now = new Date()
  return missing(s, toDay(now), now.getHours() * 60 + now.getMinutes()).length
}
/** Opening the app clears what piled up. The icon keeps showing how much is left. */
async function tidy() {
  if (!getState().nag.on) return
  if (inApp) return void ask('badge', { count: count(getState()) })
  if (navigator.setAppBadge) void navigator.setAppBadge(count(getState())).catch(() => {})
  if (!canPush() || document.visibilityState !== 'visible') return
  for (const n of await (await navigator.serviceWorker.ready).getNotifications()) n.close()
}

export function startReminders(): void {
  let timer: ReturnType<typeof setTimeout>
  const soon = () => {
    clearTimeout(timer)
    timer = setTimeout(() => void send(), 400)
  }
  onChange(() => {
    if (!getState().nag.on) return
    soon()
    void tidy()
  })
  document.addEventListener('visibilitychange', () => {
    void tidy()
    if (document.visibilityState === 'visible') soon()
    else {
      clearTimeout(timer)
      void send()
    }
  })
  window.addEventListener('online', soon)
  soon()
  void tidy()
}
