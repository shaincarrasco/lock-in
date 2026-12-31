import { useSyncExternalStore } from 'react'
import { emptyState, readState, type DayLog, type State } from './schema.ts'
import { setOwnMoves } from '../data/exercises.ts'
import { setOwnGyms } from '../data/gyms.ts'
import { setUnits } from './units.ts'
import type { Day } from './dates.ts'

const KEY = 'lock-in'
const BROKEN_KEY = 'lock-in-unreadable'

let state: State = ready(load())
let failed = false
const listeners = new Set<() => void>()

/** Never throw away data we cannot read: keep the original where it can be recovered. */
function park(raw: string) {
  try {
    localStorage.setItem(BROKEN_KEY, raw)
  } catch {
    // No room for a second copy. The original stays until the next save.
  }
}
export const forgetParked = (): void => localStorage.removeItem(BROKEN_KEY)

function load(): State {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    return emptyState()
  }
  if (!raw) return emptyState()
  try {
    const save = readState(JSON.parse(raw))
    if (save.damaged) park(raw)
    return save.state
  } catch {
    park(raw)
    return emptyState()
  }
}

/** Tells the plain functions about units and exercises before anything is drawn with them. */
function ready(s: State): State {
  setUnits(s.look.units)
  setOwnMoves(s.moves)
  setOwnGyms(s.gyms)
  return s
}

export const getState = (): State => state
export const saveFailed = (): boolean => failed

export function setState(change: (s: State) => Partial<State>): void {
  state = ready({ ...state, ...change(state) })
  persist()
}
export function replaceState(next: State): void {
  state = ready(next)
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

export const onChange = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(onChange, () => pick(state))
}
export const useSaveFailed = (): boolean => useSyncExternalStore(onChange, () => failed)

// Two open tabs must not overwrite each other.
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return
    state = ready(load())
    listeners.forEach((l) => l())
  })

export const newId = (): string => crypto.randomUUID()

export const updateDay = (day: Day, change: (d: DayLog) => DayLog): void =>
  setState((s) => ({ days: { ...s.days, [day]: change(s.days[day] ?? {}) } }))
