import type { State } from './schema.ts'

/*
 * Puts two copies of a log together. The log is cut into small parts, each with its own address, such as one meal
 * or how you slept on one day. `Seen` remembers a short print of every part as both sides last had it, which tells
 * who changed what since. A meal logged on the phone and a class added on the computer both survive.
 */
type Parts = Map<string, unknown>
export type Seen = Record<string, string>

/** Belongs to this phone, not to the person. */
const HERE = new Set<string>(['version', 'welcomed', 'nag', 'backedUpAt'])
const LISTS = ['sessions', 'foods', 'saved', 'habits', 'courses', 'studied', 'tasks', 'events', 'moves', 'gyms'] as const
const isList = (k: string): k is (typeof LISTS)[number] => (LISTS as readonly string[]).includes(k)
const SEP = '\u0000'

function cut(s: State): Parts {
  const out: Parts = new Map()
  const put = (v: unknown, ...at: string[]) => void (v !== undefined && out.set(at.join(SEP), v))
  for (const [key, value] of Object.entries(s)) {
    if (HERE.has(key)) continue
    if (isList(key)) for (const x of value as { id: string }[]) put(x, key, x.id)
    else if (key === 'goals') for (const [k, v] of Object.entries(s.goals)) put(v, key, k)
    else if (key === 'checks') for (const [k, all] of Object.entries(s.checks)) for (const [i, v] of Object.entries(all)) put(v, key, k, i)
    else if (key === 'days')
      for (const [day, log] of Object.entries(s.days))
        for (const [k, v] of Object.entries(log))
          if (k === 'notes') for (const n of log.notes ?? []) put(n, key, day, k, n.id)
          else put(v, key, day, k)
    else put(value, key)
  }
  return out
}

function join(parts: Parts, here: State): State {
  const out = { ...here, checks: {}, days: {}, goals: { ...here.goals } } as State
  for (const k of LISTS) (out[k] as unknown[]) = []
  for (const [address, v] of parts) {
    const [key, a, b, c] = address.split(SEP) as [keyof State, string, string, string]
    if (isList(key)) (out[key] as unknown[]).push(v)
    else if (key === 'goals') out.goals[a as keyof State['goals']] = v as number
    else if (key === 'checks') (out.checks[a] ??= {})[b] = v as boolean
    else if (key === 'days') {
      const log = (out.days[a] ??= {})
      if (c) (log.notes ??= []).push(v as never)
      else (log as Record<string, unknown>)[b] = v
    } else (out as Record<string, unknown>)[key] = v
  }
  out.sessions.sort((a, b) => a.startedAt - b.startedAt)
  out.foods.sort((a, b) => a.at - b.at)
  for (const d of Object.values(out.days)) d.notes?.sort((a, b) => a.at - b.at)
  return out
}

/** The same thing always prints the same, whatever order its fields are in. */
const steady = (v: unknown): string =>
  JSON.stringify(v, (_, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x,
  )
function print(v: unknown): string {
  const s = steady(v)
  let a = 7
  let b = 31
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 2654435761)
    b = Math.imul(b ^ s.charCodeAt(i), 1597334677)
  }
  return `${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`
}
const printAll = (parts: Parts): Seen => Object.fromEntries([...parts].map(([k, v]) => [k, print(v)]))

export const seen = (s: State): Seen => printAll(cut(s))
export function sameAs(s: State, base: Seen): boolean {
  const now = seen(s)
  const keys = Object.keys(now)
  return keys.length === Object.keys(base).length && keys.every((k) => now[k] === base[k])
}

/**
 * `base` is what both had last time. When both changed the same part, `prefer` wins, except that a change always
 * beats a removal: losing something is worse than seeing it twice.
 */
export function merge(here: State, there: State, base: Seen, prefer: 'here' | 'there' = 'here'): State {
  const a = cut(here)
  const b = cut(there)
  const [pa, pb] = [printAll(a), printAll(b)]
  const out: Parts = new Map()
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    const take = pa[k] === base[k] ? b : pb[k] === base[k] ? a : !b.has(k) ? a : !a.has(k) ? b : prefer === 'here' ? a : b
    if (take.has(k)) out.set(k, take.get(k))
  }
  return join(out, here)
}
