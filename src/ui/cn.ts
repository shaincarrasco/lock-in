import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Teach tailwind-merge the type scale so sizes and colours are not confused.
const merge = extendTailwindMerge({
  extend: { classGroups: { 'font-size': [{ text: ['cap', 'foot', 'sub', 'body', 'title', 'head', 'large', 'hero'] }] } },
})
export const cn = (...v: ClassValue[]): string => merge(clsx(v))
