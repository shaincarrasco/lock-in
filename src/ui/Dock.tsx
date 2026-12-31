/*
 * App bar based on Magnetic Dock from componentry.dev (MIT, © 2026 Harsh Jadhav).
 * Changed for phones: a finger can slide along the dock to pick a section, labels
 * always show, and a strip of tape glides to the section you are in.
 */
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useRef, useState, type ComponentType, type PointerEvent } from 'react'
import { cn } from './cn.ts'
import { useStill } from './hooks.ts'

export type DockItem = { id: string; label: string; icon: ComponentType<{ size?: number; strokeWidth?: number }>; badge?: number }

const REACH = 90
const LIFT = 1.28

function Item({
  item,
  x,
  active,
  aimed,
  onPick,
}: {
  item: DockItem
  x: MotionValue<number>
  active: boolean
  aimed: boolean
  onPick: () => void
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const still = useStill()
  const distance = useTransform(x, (v) => {
    const r = ref.current?.getBoundingClientRect()
    return r ? v - (r.left + r.width / 2) : Infinity
  })
  const scale = useSpring(useTransform(distance, [-REACH, 0, REACH], [1, LIFT, 1]), { damping: 20, stiffness: 300, mass: 0.5 })
  const Icon = item.icon
  return (
    <button
      ref={ref}
      type="button"
      data-dock={item.id}
      aria-current={active ? 'page' : undefined}
      onClick={onPick}
      className={cn(
        'relative flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-card',
        active || aimed ? 'text-ink' : 'text-ink-3',
      )}
    >
      <motion.span style={still ? undefined : { scale }} className="relative origin-bottom">
        <Icon size={23} strokeWidth={active ? 2.4 : 2} />
        {!!item.badge && (
          <span className="absolute -top-1.5 left-4 grid h-4 min-w-4 place-items-center rounded-full bg-rope px-1 text-[0.6875rem] leading-none font-bold text-on-rope">
            {item.badge}
            <span className="sr-only"> due soon, </span>
          </span>
        )}
      </motion.span>
      <span className="relative z-10 px-1 text-cap leading-none font-semibold">{item.label}</span>
      {active && (
        <motion.span
          layoutId="dock-tape"
          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          className="tape absolute bottom-0 h-1 w-7"
        />
      )}
    </button>
  )
}

export function Dock({ items, current, onPick }: { items: DockItem[]; current: string; onPick: (id: string) => void }) {
  const x = useMotionValue(Infinity)
  const [aimed, setAimed] = useState<string | null>(null)
  const start = useRef<number | null>(null)
  const slid = useRef(false)

  const under = (e: PointerEvent) =>
    document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-dock]')?.dataset.dock ?? null
  const reset = () => {
    x.set(Infinity)
    start.current = null
    setAimed(null)
  }
  return (
    <nav
      aria-label="Sections"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(10px,calc(env(safe-area-inset-bottom)-10px))]"
    >
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-bg to-transparent" />
      <div
        className="pointer-events-auto relative flex w-full max-w-md touch-none rounded-sheet border border-line bg-surface/90 px-1.5 py-1 shadow-float backdrop-blur-xl backdrop-saturate-150"
        onPointerDown={(e) => {
          start.current = e.clientX
          slid.current = false
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || start.current !== null) x.set(e.clientX)
          if (start.current !== null && Math.abs(e.clientX - start.current) > 14) {
            slid.current = true
            setAimed(under(e))
          }
        }}
        onPointerUp={(e) => {
          const id = under(e)
          if (slid.current && id) onPick(id)
          reset()
        }}
        onPointerCancel={reset}
        onPointerLeave={reset}
      >
        {items.map((i) => (
          <Item key={i.id} item={i} x={x} active={i.id === current} aimed={i.id === aimed} onPick={() => onPick(i.id)} />
        ))}
      </div>
    </nav>
  )
}
