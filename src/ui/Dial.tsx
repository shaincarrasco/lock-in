import { Keyboard } from 'lucide-react'
import { memo, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from './cn.ts'

const GAP = 11

const Ticks = memo(function Ticks({
  count,
  min,
  step,
  major,
  mark,
}: {
  count: number
  min: number
  step: number
  major: number
  mark?: (v: number) => string
}) {
  return Array.from({ length: count }, (_, i) => {
    const v = Math.round((min + i * step) * 100) / 100
    const big = Math.abs(v / major - Math.round(v / major)) < 1e-6
    return (
      <span key={i} className="relative h-full shrink-0 snap-center" style={{ width: GAP }}>
        <span className={cn('absolute top-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full', big ? 'h-7 bg-ink-3' : 'h-4 bg-ink-3/45')} />
        {big && (
          <span className="absolute top-8 left-1/2 -translate-x-1/2 text-foot whitespace-nowrap text-ink-2">{mark ? mark(v) : v}</span>
        )}
      </span>
    )
  })
})

/** A ruler you scroll sideways to set a number. It saves where it stops, and only if a person moved it. */
export function Dial({
  label,
  unit,
  min,
  max,
  step,
  major,
  value,
  start,
  onSet,
  onType,
  big,
  say,
  mark,
}: {
  label: string
  unit: string
  min: number
  max: number
  step: number
  major: number
  /** What is saved. Undefined until something is. */
  value: number | undefined
  /** Where the dial rests before anything is saved. */
  start: number
  onSet: (v: number) => void
  onType?: () => void
  /** The number alone, as large as it gets. For a screen that already asked the question. */
  big?: boolean
  /** Writes the value another way, like feet and inches. Must not change between renders, and neither must `mark`. */
  say?: (v: number) => string
  mark?: (v: number) => string
}) {
  const box = useRef<HTMLDivElement>(null)
  const touched = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const count = Math.round((max - min) / step) + 1
  const indexOf = (v: number) => Math.min(count - 1, Math.max(0, Math.round((v - min) / step)))
  const valueAt = (i: number) => Math.round((min + i * step) * 100) / 100
  const at = value ?? start
  const [live, setLive] = useState(() => indexOf(at))
  const target = indexOf(at)
  const [last, setLast] = useState(target)
  if (last !== target) {
    setLast(target)
    setLive(target)
  }
  const moving = live !== target
  // A typed value can sit between two ticks, so show it as it is until the dial moves.
  const shown = moving ? valueAt(live) : value === undefined ? valueAt(live) : value

  const latest = useRef({ onSet, value })
  useEffect(() => {
    latest.current = { onSet, value }
  })
  useEffect(() => () => clearTimeout(timer.current), [])

  useLayoutEffect(() => {
    const el = box.current
    if (el && Math.round(el.scrollLeft / GAP) !== target) el.scrollLeft = target * GAP
  }, [target])

  const save = (i: number) => {
    const v = valueAt(i)
    const now = latest.current.value
    if (now === undefined || indexOf(now) !== i) latest.current.onSet(v)
  }
  const onScroll = () => {
    const i = Math.min(count - 1, Math.max(0, Math.round(box.current!.scrollLeft / GAP)))
    if (!touched.current) return
    setLive(i)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => save(i), 220)
  }
  const onKey = (e: KeyboardEvent) => {
    const move = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      return save(live)
    }
    if (!move) return
    e.preventDefault()
    touched.current = true
    box.current!.scrollLeft = Math.min(count - 1, Math.max(0, live + move)) * GAP
  }
  const touch = () => (touched.current = true)
  const number = (
    <>
      <span className="wide text-hero font-extrabold">{say ? say(shown) : shown}</span>
      {unit && <span className="text-title text-ink-2">{unit}</span>}
    </>
  )

  return (
    <div data-vaul-no-drag>
      {big && onType && (
        <button
          type="button"
          onClick={onType}
          className="tap mx-auto mb-2 flex items-baseline gap-1.5"
          aria-label={`${shown} ${unit}. Type it`}
        >
          {number}
        </button>
      )}
      {big && !onType && <p className="mb-2 flex items-baseline justify-center gap-1.5">{number}</p>}
      <div className={cn('flex min-h-11 items-center justify-between gap-3 px-4', big && 'hidden')}>
        <span className="font-semibold">{label}</span>
        <span className="flex items-center gap-1">
          <span className={cn('text-head font-bold tabular-nums', value === undefined && !moving && 'text-ink-2')}>
            {shown} <span className="text-sub font-normal text-ink-2">{unit}</span>
          </span>
          {value === undefined && !moving ? (
            <button
              type="button"
              aria-label={`Save ${shown} ${unit} for ${label.toLowerCase()}`}
              onClick={() => save(live)}
              className="tap ml-2 min-h-11 rounded-full bg-sunken px-4 text-sub font-semibold"
            >
              Save
            </button>
          ) : (
            onType && (
              <button
                type="button"
                aria-label={`Type ${label.toLowerCase()}`}
                onClick={onType}
                className="tap -mr-2 grid size-11 place-items-center rounded-full text-ink-2"
              >
                <Keyboard size={19} />
              </button>
            )
          )}
        </span>
      </div>
      <div className="@container relative mt-1">
        <div
          ref={box}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={shown}
          aria-valuetext={`${say ? say(shown) : `${shown} ${unit}`}${value === undefined ? ', not saved yet' : ''}`}
          onScroll={onScroll}
          onPointerDown={touch}
          onTouchStart={touch}
          onWheel={touch}
          onKeyDown={onKey}
          onClick={(e) => {
            touch()
            const r = e.currentTarget.getBoundingClientRect()
            const by = Math.round((e.clientX - r.left - r.width / 2) / GAP)
            if (by) e.currentTarget.scrollTo({ left: (live + by) * GAP, behavior: 'smooth' })
            else save(live)
          }}
          className="no-bar h-15 cursor-pointer snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-control"
        >
          <div aria-hidden className="flex h-full w-max pt-1" style={{ paddingInline: `calc(50cqw - ${GAP / 2}px)` }}>
            <Ticks count={count} min={min} step={step} major={major} {...(mark && { mark })} />
          </div>
        </div>
        <span aria-hidden className="tape pointer-events-none absolute top-0 left-1/2 h-9 w-1.5 -translate-x-1/2" />
      </div>
    </div>
  )
}
