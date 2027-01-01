import { useSyncExternalStore } from 'react'
import { setBlocking, waits } from './gate.ts'
import { getState, onChange, useStore } from './store.ts'

/*
 * The iPhone app is this same page inside a small Swift app (`ios/`). This is everything the two say to each other.
 * On the website `inApp` is false and none of it runs.
 */
export const inApp = import.meta.env.MODE === 'ios'
/** What waits for the workout. The app lets people pick, and Apple never tells it which ones they picked. */
export const THEM = inApp ? 'Your apps' : 'Instagram and TikTok'

type Answer = 'yes' | 'no' | 'unasked'
export type Shield = { on: boolean; picked: number; allowed: Answer; notify: Answer; why?: string }
type Act = 'status' | 'block' | 'pick' | 'waits' | 'nags' | 'notify' | 'keep' | 'badge' | 'buzz' | 'settings'
type Handler = { postMessage: (m: object) => Promise<unknown> }

let shield: Shield = { on: false, picked: 0, allowed: 'unasked', notify: 'unasked' }
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export const useShield = (): Shield => useSyncExternalStore(subscribe, () => shield)
/** True when something waits for the workout, whichever way it was set up. */
export function useBlocking(): boolean {
  const app = useShield().on
  const site = useStore((s) => !!s.gate)
  return inApp ? app : site
}

/** Asks the Swift side to do one thing. It always answers with how things are now. */
export async function tell(act: Act, body: object = {}): Promise<Shield> {
  const lock = (window as { webkit?: { messageHandlers?: { lock?: Handler } } }).webkit?.messageHandlers?.lock
  if (!inApp || !lock) return shield
  const next = (await lock.postMessage({ act, ...body })) as Shield
  const same = JSON.stringify(next) === JSON.stringify(shield)
  shield = next
  setBlocking(next.on)
  if (!same) listeners.forEach((l) => l())
  return next
}

/** When the apps wait, for the week ahead. The phone keeps to it with Lock closed. */
export const tellWaits = (): Promise<Shield> => tell('waits', { list: waits(getState(), Date.now(), true) })
/** Turns it on or off. Asks for Screen Time the first time. */
export async function block(on: boolean): Promise<Shield> {
  if (on) await tellWaits()
  return tell('block', { on })
}

export function startNative(): void {
  if (!inApp) return
  setBlocking(false)
  let timer: ReturnType<typeof setTimeout>
  const send = () => {
    clearTimeout(timer)
    void tellWaits()
    // A second copy outside the web page's own storage, which iOS may clear.
    void tell('keep', { text: JSON.stringify(getState()) })
  }
  onChange(() => {
    clearTimeout(timer)
    timer = setTimeout(send, 250)
  })
  // Swift says so each time the app comes back to the front.
  window.addEventListener('lock-awake', send)
  document.addEventListener('visibilitychange', send)
  send()
}
