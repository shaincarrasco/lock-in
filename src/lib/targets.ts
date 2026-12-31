import { today } from './dates.ts'
import type { Profile, State } from './schema.ts'

/*
 * A starting point, not a measurement.
 * Energy at rest: Mifflin-St Jeor, https://pubmed.ncbi.nlm.nih.gov/2305711/
 * Protein: muscle gains level off near 1.6 g per kg a day, https://pmc.ncbi.nlm.nih.gov/articles/PMC5867436/
 */
export const ACTIVITY: { value: Whole['activity']; label: string; detail: string; times: number }[] = [
  { value: 'sitting', label: 'Mostly sitting', detail: 'Little exercise', times: 1.2 },
  { value: 'light', label: 'A bit active', detail: 'Exercise 1 to 3 days a week', times: 1.375 },
  { value: 'active', label: 'Active', detail: 'Exercise 3 to 5 days a week', times: 1.55 },
  { value: 'very', label: 'Very active', detail: 'Hard exercise 6 or 7 days a week', times: 1.725 },
]
export const GOAL: { value: Whole['goal']; label: string; detail: string; change: number }[] = [
  { value: 'lose', label: 'Lose fat', detail: 'Eat about 500 calories under', change: -500 },
  { value: 'keep', label: 'Stay where I am', detail: 'Eat what you burn', change: 0 },
  { value: 'gain', label: 'Build muscle', detail: 'Eat about 300 calories over', change: 300 },
]

const KG = 0.45359237
export const feet = (inches: number): string => `${Math.floor(inches / 12)}\u2032${Math.round(inches % 12)}\u2033`
export const thisYear = (): number => Number(today().slice(0, 4))
export const ageFrom = (born: number): number => thisYear() - born

type Whole = { [K in keyof Profile]: NonNullable<Profile[K]> }
/** The profile, once every question that calories need is answered. */
export function whole(p: Profile | null): Whole | null {
  if (!p) return null
  const { name, born, height, activity, goal } = p
  return born && height && activity && goal ? { name, born, height, activity, goal } : null
}

export type Targets = { kcal: number; protein: number; carbs: number; fat: number; note: string | null }

/** Calories and macros for a body and a goal. `note` says when the goal was held back, and why. */
export function targets(p: Whole, body: State['body'], pounds: number): Targets {
  const kg = pounds * KG
  const cm = p.height * 2.54
  const age = ageFrom(p.born)
  const bmi = kg / (cm / 100) ** 2
  const rest = 10 * kg + 6.25 * cm - 5 * age + (body === 'male' ? 5 : -161)
  const burn = rest * ACTIVITY.find((a) => a.value === p.activity)!.times
  const young = age < 18
  const light = bmi < 18.5
  const held = p.goal === 'lose' && (young || light)
  const floor = body === 'male' ? 1500 : 1200
  const wanted = burn + (held ? 0 : GOAL.find((g) => g.value === p.goal)!.change)
  // Never pushed under the floor, and never told to eat more than they burn just to reach it.
  const kcal = Math.round((p.goal === 'lose' ? Math.max(wanted, Math.min(floor, burn)) : wanted) / 50) * 50
  // Past a BMI of 27, protein follows the weight that would be 27, not all of it.
  const lean = Math.min(kg, 27 * (cm / 100) ** 2)
  const protein = Math.round((lean * 1.8) / 5) * 5
  return {
    note: !held
      ? null
      : young
        ? 'This keeps your weight steady. Under 18, eating less than you burn is one to ask a doctor about.'
        : 'This keeps your weight steady, because you are already light for your height.',
    ...split(kcal, protein),
  }
}
/** Shares out calories around the protein: about 27% fat, the rest carbs. */
export function split(kcal: number, protein: number): Pick<Targets, 'kcal' | 'protein' | 'carbs' | 'fat'> {
  const fat = Math.round((kcal * 0.27) / 9 / 5) * 5
  return { kcal, protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4 / 5) * 5) }
}

/** The last weight written down, whichever day that was. */
export const lastWeight = (days: State['days']): number | undefined =>
  Object.entries(days)
    .filter(([, d]) => d.weight)
    .sort(([a], [b]) => b.localeCompare(a))[0]?.[1].weight
