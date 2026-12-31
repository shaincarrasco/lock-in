export type Quick =
  | { kind: 'water'; oz: number }
  | { kind: 'sleep'; hours: number }
  | { kind: 'weight'; lb: number }
  | { kind: 'mood'; value: number }
  | { kind: 'energy'; value: number }
  | { kind: 'note'; text: string; minutes?: number }

const NUM = '(\\d+(?:\\.\\d+)?)'
const ML_PER_OZ = 29.5735
const r1 = (n: number) => Math.round(n * 10) / 10

function hours(s: string): number | null {
  const hm = s.match(/^(\d{1,2})\s*(?:h|hr|hrs|hours?|:)\s*(\d{1,2})\s*(?:m|mins?|minutes?)?$/)
  if (hm) return r1(Number(hm[1]) + Number(hm[2]) / 60)
  const h = s.match(new RegExp(`^${NUM}\\s*(?:h|hr|hrs|hours?)?$`))
  return h ? Number(h[1]) : null
}

/** Turns one plain line into a log. Anything it does not recognise becomes a note, so nothing is lost. */
export function parseQuick(input: string, metric = false): Quick | null {
  const text = input.trim().replace(/\s+/g, ' ')
  if (!text) return null
  const t = text.toLowerCase()
  const note: Quick = { kind: 'note', text }

  let m =
    t.match(new RegExp(`^(?:water|drank|drink|h2o)\\s+${NUM}\\s*(oz|ml|l|cups?|bottles?)?(?: of water)?$`)) ??
    t.match(new RegExp(`^()${NUM}\\s*(oz|ml|l|cups?)\\s+(?:of )?water$`))
  if (m) {
    const [v, unit] = m.length === 4 ? [Number(m[2]), m[3]] : [Number(m[1]), m[2]]
    const oz =
      unit === 'ml'
        ? v / ML_PER_OZ
        : unit === 'l'
          ? (v * 1000) / ML_PER_OZ
          : unit?.startsWith('cup')
            ? v * 8
            : unit?.startsWith('bottle')
              ? v * 16.9
              : metric && !unit
                ? v / ML_PER_OZ
                : v
    return oz > 0 && oz <= 300 ? { kind: 'water', oz: Math.round(oz) } : note
  }
  m = t.match(/^(?:slept|sleep)\s+(?:for )?(.+)$/)
  if (m) {
    const h = hours(m[1]!)
    return h !== null && h > 0 && h <= 24 ? { kind: 'sleep', hours: h } : note
  }
  m = t.match(new RegExp(`^(?:weight|weigh|weighed|wt)\\s+${NUM}\\s*(lbs?|kg)?$`))
  if (m) {
    const lb = m[2] === 'kg' || (metric && !m[2]) ? r1(Number(m[1]) * 2.20462) : Number(m[1])
    return lb >= 50 && lb <= 700 ? { kind: 'weight', lb } : note
  }
  m = t.match(/^(mood|energy)\s+([1-5])$/)
  if (m) return { kind: m[1] as 'mood' | 'energy', value: Number(m[2]) }

  m = t.match(new RegExp(`^(.+?)\\s+(?:for )?${NUM}\\s*(m|mins?|minutes?|h|hrs?|hours?)$`))
  if (m) {
    const minutes = Math.round(Number(m[2]) * (m[3]!.startsWith('h') ? 60 : 1))
    // "ran 800m" is a distance.
    if (minutes > 0 && minutes <= 1440 && !(m[3] === 'm' && minutes > 300))
      return { kind: 'note', text: text.slice(0, m[1]!.length), minutes }
  }
  return note
}
