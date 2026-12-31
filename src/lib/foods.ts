import common from '../data/common-foods.json'
import type { Amounts } from '../data/nutrients.ts'

export type Food = { id: string; name: string; extra: string; portion: string; grams: number; per100: Amounts }
type Row = [string, string, string, string, number, Amounts]
const toFood = ([id, name, extra, portion, grams, per100]: Row): Food => ({ id, name, extra, portion, grams, per100 })

export const COMMON: Food[] = (common as Row[]).map(toFood)

let all: Promise<Food[]> | null = null
/** All 8,000+ USDA foods. Loaded on first search, then cached for offline use. */
export const loadAll = (): Promise<Food[]> =>
  (all ??= fetch(`${import.meta.env.BASE_URL}data/usda.json`)
    .then((r) => {
      if (!r.ok) throw new Error('offline')
      return r.json() as Promise<Row[]>
    })
    .then((rows) => rows.map(toFood))
    .catch((e: unknown) => {
      all = null
      throw e
    }))

/** Every word must match. Names that start with the first word come first, then shorter names. */
export function search(foods: Food[], query: string, limit = 30): Food[] {
  const words = query
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean)
  if (!words.length) return []
  const score = (f: Food) => {
    const name = f.name.toLowerCase()
    const hay = `${name} ${f.extra}`
    let s = 0
    for (const w of words) {
      const i = hay.search(new RegExp(`(^|[^a-z])${w.replace(/[^a-z0-9%]/g, '')}`))
      if (i < 0) return -1
      s += i === 0 ? 40 : i < name.length ? 20 : 5
    }
    return s - name.length / 10 + 100
  }
  return foods
    .map((f) => [score(f), f] as const)
    .filter(([s]) => s >= 0)
    .sort((a, b) => b[0] - a[0])
    .slice(0, limit)
    .map(([, f]) => f)
}
