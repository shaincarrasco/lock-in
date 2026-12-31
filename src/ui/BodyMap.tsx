import { memo } from 'react'
import paths from '../data/body-paths.json'
import { MUSCLE_NAMES, type Muscle } from '../data/exercises.ts'
import { useStore } from '../lib/store.ts'

/* Artwork: react-muscle-highlighter (MIT, © 2024 My Muscle Contributors). */
export type Side = 'front' | 'back'
export const VIEW = {
  male: { front: '90 60 544 1340', back: '814 60 544 1340' },
  female: { front: '45 60 544 1380', back: '870 40 544 1380' },
} as const

const count = (muscles: Set<string>, parts: Record<string, string>) => [...muscles].filter((m) => m in parts).length
/** The side that shows more of the working muscles. */
export function bestSide(main: Set<string>): Side {
  const b = paths.male
  return count(main, b.back.parts) > count(main, b.front.parts) || main.has('triceps') || main.has('trapezius') ? 'back' : 'front'
}

export const BodyMap = memo(function BodyMap({
  main,
  also,
  side,
  className,
}: {
  main: Set<string>
  also: Set<string>
  side: Side
  className?: string
}) {
  const sex = useStore((s) => s.body)
  const art = paths[sex][side]
  const names = [...main].map((m) => MUSCLE_NAMES[m as Muscle]).join(', ')
  return (
    <svg viewBox={VIEW[sex][side]} role="img" aria-label={`Body from the ${side}. Working: ${names || 'none'}`} className={className}>
      {Object.entries(art.parts).map(([slug, d]) => (
        <path
          key={slug}
          d={d}
          data-on={main.has(slug) ? 'main' : also.has(slug) ? 'also' : undefined}
          fill={main.has(slug) ? 'var(--rope-ink)' : also.has(slug) ? 'var(--muscle-also)' : 'var(--muscle)'}
          style={{ transition: 'fill 320ms var(--ease-out)' }}
        />
      ))}
    </svg>
  )
})
