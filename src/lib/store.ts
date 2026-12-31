import { useSyncExternalStore } from 'react'
import { emptyState, StateSchema, type DayLog, type State } from './schema.ts'
import type { Day } from './dates.ts'

const KEY = 'lock-in'
const BROKEN_KEY = 'lock-in-unreadable'

let state: State = load()
let failed = false
const listeners = new Set<() => void>()

function load(): State {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    return emptyState()
  }
  if (!raw) return emptyState()
  try {
    const parsed = StateSchema.safeParse({ ...emptyState(), ...JSON.parse(raw) })
    if (parsed.success) return parsed.data
  } catch {
    // Not JSON. Fall through and keep a copy.
  }
  // Never throw away data we cannot read: park it where it can be recovered.
  localStorage.setItem(BROKEN_KEY, raw)
  return emptyState()
}

export const getState = (): State => state
export const saveFailed = (): boolean => failed

export function setState(change: (s: State) => Partial<State>): void {
  state = { ...state, ...change(state) }
  persist()
}
export function replaceState(next: State): void {
  state = next
  persist()
}
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    failed = false
  } catch {
    failed = true
  }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => pick(state))
}
export const useSaveFailed = (): boolean => useSyncExternalStore(subscribe, () => failed)

// Two open tabs must not overwrite each other.
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return
    state = load()
    listeners.forEach((l) => l())
  })

export const newId = (): string => crypto.randomUUID()

export const updateDay = (day: Day, change: (d: DayLog) => DayLog): void =>
  setState((s) => ({ days: { ...s.days, [day]: change(s.days[day] ?? {}) } }))
