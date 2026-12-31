import type { Exercise } from '../data/exercises.ts'
import type { Look } from './schema.ts'
import { feet } from './targets.ts'

/*
 * Everything is saved in pounds, ounces and inches, so changing units never touches a log. These turn a saved
 * number into what is shown, and what is typed back into what is saved.
 */
const LB = 0.45359237
const ML = 29.5735
const round = (n: number, to: number) => Math.round(Math.round(n / to) * to * 1000) / 1000

let units: Look['units'] = 'us'
/** Set by the store. Read by plain functions, so they do not each need it passed in. */
export const setUnits = (u: Look['units']): void => void (units = u)
export const metric = (): boolean => units === 'metric'

export const lb = (): string => (metric() ? 'kg' : 'lb')
/** What is on the bar. */
export const lift = (pounds: number): number => (metric() ? round(pounds * LB, 0.25) : pounds)
export const fromLift = (n: number): number => (metric() ? round(n / LB, 0.001) : n)
/** The smallest jump, as shown: 5 lb is 2.5 kg. */
export const jump = (step: number): number => (metric() ? round(step / 2, 0.25) : step)
/** A weight you can really load in these units. */
export const fit = (pounds: number, step: number): number => (metric() ? fromLift(round(pounds * LB, jump(step))) : pounds)

export const body = (pounds: number): number => (metric() ? round(pounds * LB, 0.1) : pounds)
export const fromBody = fromLift
export const height = (inches: number): string => (metric() ? `${Math.round(inches * 2.54)} cm` : feet(inches))

export const drink = (): string => (metric() ? 'ml' : 'oz')
export const water = (oz: number): number => (metric() ? round(oz * ML, 10) : Math.round(oz * 10) / 10)
export const fromWater = (n: number): number => (metric() ? round(n / ML, 0.01) : n)

export const loadText = (e: Pick<Exercise, 'load'>, w: number): string =>
  e.load === 'added' ? (w ? `+${lift(w)} ${lb()}` : 'Bodyweight') : `${lift(w)} ${lb()}${e.load === 'each hand' ? ' each' : ''}`
export const moved = (pounds: number): string => `${Math.round(metric() ? pounds * LB : pounds).toLocaleString('en-US')} ${lb()}`
