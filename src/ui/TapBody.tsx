import paths from '../data/body-paths.json'
import { isSpot, SPOT_NAMES, type Spot } from '../data/recovery.ts'
import { useStore } from '../lib/store.ts'
import { VIEW, type Side } from './BodyMap.tsx'

/** The body as buttons. A wide unseen outline makes thin muscles easy to hit. */
export function TapBody({ side, on, onTap, className }: { side: Side; on: Spot[]; onTap: (s: Spot) => void; className?: string }) {
  const sex = useStore((s) => s.body)
  const parts = Object.entries(paths[sex][side].parts)
  return (
    <svg viewBox={VIEW[sex][side]} role="group" aria-label={`Body from the ${side}`} className={className}>
      {parts.map(([slug, d]) => {
        if (!isSpot(slug)) return <path key={slug} d={d} fill="var(--muscle)" />
        const picked = on.includes(slug)
        return (
          <path
            key={slug}
            d={d}
            role="button"
            tabIndex={0}
            aria-pressed={picked}
            aria-label={`${SPOT_NAMES[slug]}, ${side}`}
            fill={picked ? 'var(--rope-ink)' : 'var(--muscle)'}
            stroke="transparent"
            strokeWidth={26}
            pointerEvents="all"
            className="cursor-pointer outline-none focus-visible:stroke-ink focus-visible:[stroke-width:6]"
            style={{ transition: 'fill 160ms var(--ease-out)' }}
            onClick={() => onTap(slug)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return
              e.preventDefault()
              onTap(slug)
            }}
          />
        )
      })}
    </svg>
  )
}
