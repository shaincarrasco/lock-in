import type { Food } from '../../lib/foods.ts'
import type { MealItem } from '../../lib/foodphoto.ts'
import { timesPortion } from '../../lib/portion.ts'
import { scale } from '../../data/nutrients.ts'
import type { Day } from '../../lib/dates.ts'
import type { FoodEntry, SavedFood } from '../../lib/schema.ts'
import { newId, setState } from '../../lib/store.ts'
import { toast } from 'sonner'

const add = (entries: FoodEntry[]) => {
  const ids = new Set(entries.map((e) => e.id))
  setState((s) => ({ foods: [...s.foods, ...entries] }))
  toast(entries.length === 1 ? `Added ${entries[0]!.name}` : `Added ${entries.length} foods`, {
    action: { label: 'Undo', onClick: () => setState((s) => ({ foods: s.foods.filter((f) => !ids.has(f.id)) })) },
  })
}
const base = (date: Day) => ({ id: newId(), date, at: Date.now() })

export const addFood = (date: Day, f: Food, grams: number, portion: string): void =>
  add([{ ...base(date), name: f.name, portion, grams, ref: f.id, amounts: scale(f.per100, grams), source: 'usda' }])
export const addMeal = (date: Day, items: MealItem[]): void => {
  const group = newId()
  add(
    items.map((i) => ({
      ...base(date),
      name: i.name,
      portion: i.portion || `${Math.round(i.grams)} g`,
      grams: i.grams,
      amounts: i.amounts,
      source: 'photo',
      group,
    })),
  )
}
export const addSaved = (date: Day, f: SavedFood, times = 1): void =>
  add([
    {
      ...base(date),
      name: f.name,
      portion: timesPortion(f.portion, times),
      ref: f.id,
      amounts: f.amounts.map((v) => (v === null ? null : v * times)),
      source: f.supplement ? 'supplement' : 'custom',
    },
  ])
export const repeat = (date: Day, e: FoodEntry): void => {
  const { group: _, ...rest } = e
  add([{ ...rest, ...base(date) }])
}
/** Changes the amount of something already logged. Nutrients scale with it. */
export const resize = (id: string, factor: number): void =>
  setState((s) => ({
    foods: s.foods.map((f) =>
      f.id === id
        ? {
            ...f,
            portion: timesPortion(f.portion, factor),
            ...(f.grams !== undefined && { grams: f.grams * factor }),
            amounts: f.amounts.map((v) => (v === null ? null : v * factor)),
          }
        : f,
    ),
  }))
export const removeFood = (e: FoodEntry): void => {
  setState((s) => ({ foods: s.foods.filter((f) => f.id !== e.id) }))
  toast(`Removed ${e.name}`, { action: { label: 'Undo', onClick: () => setState((s) => ({ foods: [...s.foods, e] })) } })
}
export const removeSaved = (f: SavedFood): void => {
  setState((s) => ({ saved: s.saved.filter((x) => x.id !== f.id) }))
  toast(`Removed ${f.name}`, { action: { label: 'Undo', onClick: () => setState((s) => ({ saved: [...s.saved, f] })) } })
}
