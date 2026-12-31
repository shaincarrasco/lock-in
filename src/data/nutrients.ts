/** Order matches the arrays in common-foods.json and usda.json. See scripts/build-foods.py. */
type Nutrient = {
  key: string
  name: string
  unit: 'kcal' | 'g' | 'mg' | 'mcg'
  group: 'macro' | 'vitamin' | 'mineral'
  /** FDA Daily Value for adults, or null when set by the person's own goals. */
  dv: number | null
  /** A ceiling, not a target. */
  limit?: boolean
}
const n = (key: string, name: string, unit: Nutrient['unit'], group: Nutrient['group'], dv: number | null, limit = false): Nutrient => ({
  key,
  name,
  unit,
  group,
  dv,
  limit,
})

export const NUTRIENTS: Nutrient[] = [
  n('kcal', 'Calories', 'kcal', 'macro', null),
  n('protein', 'Protein', 'g', 'macro', null),
  n('carbs', 'Carbs', 'g', 'macro', null),
  n('fat', 'Fat', 'g', 'macro', null),
  n('fiber', 'Fiber', 'g', 'macro', 28),
  n('sugar', 'Sugar', 'g', 'macro', null),
  n('satFat', 'Saturated fat', 'g', 'macro', 20, true),
  n('sodium', 'Sodium', 'mg', 'mineral', 2300, true),
  n('vitA', 'Vitamin A', 'mcg', 'vitamin', 900),
  n('vitC', 'Vitamin C', 'mg', 'vitamin', 90),
  n('vitD', 'Vitamin D', 'mcg', 'vitamin', 20),
  n('vitE', 'Vitamin E', 'mg', 'vitamin', 15),
  n('vitK', 'Vitamin K', 'mcg', 'vitamin', 120),
  n('b1', 'Thiamin (B1)', 'mg', 'vitamin', 1.2),
  n('b2', 'Riboflavin (B2)', 'mg', 'vitamin', 1.3),
  n('b3', 'Niacin (B3)', 'mg', 'vitamin', 16),
  n('b5', 'Pantothenic acid (B5)', 'mg', 'vitamin', 5),
  n('b6', 'Vitamin B6', 'mg', 'vitamin', 1.7),
  n('folate', 'Folate', 'mcg', 'vitamin', 400),
  n('b12', 'Vitamin B12', 'mcg', 'vitamin', 2.4),
  n('choline', 'Choline', 'mg', 'vitamin', 550),
  n('calcium', 'Calcium', 'mg', 'mineral', 1300),
  n('iron', 'Iron', 'mg', 'mineral', 18),
  n('magnesium', 'Magnesium', 'mg', 'mineral', 420),
  n('phosphorus', 'Phosphorus', 'mg', 'mineral', 1250),
  n('potassium', 'Potassium', 'mg', 'mineral', 4700),
  n('zinc', 'Zinc', 'mg', 'mineral', 11),
  n('copper', 'Copper', 'mg', 'mineral', 0.9),
  n('manganese', 'Manganese', 'mg', 'mineral', 2.3),
  n('selenium', 'Selenium', 'mcg', 'mineral', 55),
]
export type Amounts = (number | null)[]
export const indexOf = (key: string): number => NUTRIENTS.findIndex((x) => x.key === key)
export const KCAL = 0,
  PROTEIN = 1,
  CARBS = 2,
  FAT = 3,
  FIBER = 4

export const scale = (per100: Amounts, grams: number): Amounts => per100.map((v) => (v === null ? null : (v * grams) / 100))

/** Sums foods. `known` counts how many foods had data for each nutrient, so gaps show as gaps. */
export function total(items: Amounts[]): { sum: number[]; known: number[] } {
  const sum = NUTRIENTS.map(() => 0)
  const known = NUTRIENTS.map(() => 0)
  for (const a of items)
    NUTRIENTS.forEach((_, i) => {
      const v = a[i]
      if (typeof v === 'number') {
        sum[i]! += v
        known[i]! += 1
      }
    })
  return { sum, known }
}
export const show = (v: number): string =>
  v >= 100 ? Math.round(v).toLocaleString('en-US') : v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10)
/** A label without calories is a gap, not a zero. */
export const calories = (a: Amounts, times = 1): string =>
  typeof a[KCAL] === 'number' ? `${show(a[KCAL] * times)} cal` : 'calories unknown'
