import type { Exercise } from '../../data/exercises.ts'
import type { LoggedSet } from '../../lib/schema.ts'

export const loadText = (e: Exercise, w: number): string =>
  e.load === 'added' ? (w ? `+${w} lb` : 'Bodyweight') : e.load === 'each hand' ? `${w} lb each` : `${w} lb`
export const setsText = (sets: LoggedSet[]): string => sets.map((s) => s.reps).join(', ')
