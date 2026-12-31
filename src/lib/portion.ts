const HALVES: Record<string, number> = { '½': 0.5, '1½': 1.5 }
const say = (n: number) => (n === 0.5 ? '½' : n === 1.5 ? '1½' : String(Math.round(n * 100) / 100))

/** "1.5 of 2 × 1 cup" reads as "3 × 1 cup", so labels never pile up. */
export function timesPortion(portion: string, times: number): string {
  const m = portion.match(/^(\d+(?:\.\d+)?|1?½) × (.+)$/)
  const total = times * (m ? (HALVES[m[1]!] ?? Number(m[1])) : 1)
  const one = m ? m[2]! : portion
  return (Math.abs(total - 1) < 0.005 ? one : `${say(total)} × ${one}`).slice(0, 80)
}
