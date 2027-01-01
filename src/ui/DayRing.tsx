import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { clock, toMin } from '../lib/dates.ts'
import type { CalendarEvent } from '../lib/schema.ts'
import { cn } from './cn.ts'

const DAY = 1440
const R = 138
/** Midnight at the bottom, noon at the top, so the day runs left to right like the sun. */
const angle = (min: number) => (min / DAY) * 360 + 180
const at = (min: number, r: number) => {
  const a = (angle(min) * Math.PI) / 180
  return `${(150 + r * Math.sin(a)).toFixed(2)} ${(150 - r * Math.cos(a)).toFixed(2)}`
}
const TICKS = Array.from({ length: 96 }, (_, i) => i * 15)

/** Today as a dial: hours gone by, what is planned, and tape at this minute. What matters now goes in the middle. */
export function DayRing({
  now,
  events,
  children,
  small,
  className,
}: {
  now: number
  events: CalendarEvent[]
  children?: ReactNode
  /** Leaves out the hours, for when it is too small to read them. */
  small?: boolean
  className?: string
}) {
  const timed = events.filter((e) => e.start && e.end && toMin(e.end) > toMin(e.start))
  const said = timed.map((e) => `${e.title} ${clock(e.start!)} to ${clock(e.end!)}`)
  return (
    <div className={cn('relative grid aspect-square place-items-center', className)}>
      <motion.svg
        viewBox="0 0 300 300"
        role="img"
        aria-label={`Your day so far. ${said.join(', ') || 'Nothing planned'}`}
        className="absolute inset-0 size-full"
        initial={{ rotate: -50, opacity: 0 }}
        animate={{ rotate: 0, opacity: 1 }}
        transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {TICKS.map((m) => {
          const hour = m % 180 === 0
          return (
            <path
              key={m}
              d={`M${at(m, R)}L${at(m, R - (hour ? 13 : 7))}`}
              stroke={m <= now ? 'var(--ink)' : 'var(--ink-3)'}
              strokeOpacity={m <= now ? 0.9 : 0.42}
              strokeWidth={small ? 2.6 : 1.8}
              strokeLinecap="round"
            />
          )
        })}
        {timed.map((e) => (
          <path
            key={e.id}
            d={`M${at(toMin(e.start!), 148)}A148 148 0 0 1 ${at(toMin(e.end!), 148)}`}
            fill="none"
            stroke={e.type === 'workout' ? 'var(--rope-ink)' : 'var(--ink-3)'}
            strokeWidth={small ? 5 : 3.5}
            strokeLinecap="round"
          />
        ))}
        {!small &&
          (
            [
              [360, '6 AM'],
              [720, 'Noon'],
              [1080, '6 PM'],
            ] as const
          ).map(([m, name]) => {
            const [x, y] = at(m, m === 720 ? 114 : 106).split(' ')
            return (
              <text
                key={m}
                className="@max-[12rem]:hidden"
                x={x}
                y={Number(y) + 4}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                fill="var(--ink-2)"
              >
                {name}
              </text>
            )
          })}
        <g transform={`rotate(${angle(now)} 150 150)`}>
          <rect x={146.5} y={2} width={7} height={26} rx={1.5} fill="var(--tape)" transform="rotate(-3 150 15)" />
        </g>
      </motion.svg>
      <div className="relative">{children}</div>
    </div>
  )
}
