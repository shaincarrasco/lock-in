/**
 * One number and it saves. 4 to 9 can only be a finished answer, so they save at once.
 * 1, 2 and 3 might be the start of 12 or 20, so they wait a moment for a second digit.
 */
export const WAIT_MS = 1100
export type RepInput = { value: string; commit: 'now' | 'wait' | 'none' }

export function typeDigit(current: string, digit: string): RepInput {
  const value = current + digit
  if (value === '0') return { value: '', commit: 'none' }
  if (value.length >= 2) return { value: value.slice(0, 2), commit: 'now' }
  return { value, commit: Number(value) >= 4 ? 'now' : 'wait' }
}
