import type { LoggedSet } from '../../lib/schema.ts'

export { loadText } from '../../lib/units.ts'
export const setsText = (sets: LoggedSet[]): string => sets.map((s) => s.reps).join(', ')
