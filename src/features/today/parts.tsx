import { Check } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Day } from '../../lib/dates.ts'
import { updateDay, useStore } from '../../lib/store.ts'
import { body, drink, fromBody, fromWater, lb, metric, water as asDrink } from '../../lib/units.ts'
import { cn } from '../../ui/cn.ts'
import { Dial } from '../../ui/Dial.tsx'
import { Button, Num, Rope } from '../../ui/kit.tsx'
import { AskSheet } from './AskSheet.tsx'
import { change, set } from './log.ts'

/** The last number logged before this day, so a dial starts close to the answer. */
export function useRecent(day: Day): { sleep: number | undefined; weight: number | undefined } {
  const days = useStore((s) => s.days)
  return useMemo(() => {
    const before = Object.entries(days)
      .filter(([d]) => d < day)
      .sort(([a], [b]) => b.localeCompare(a))
    return { sleep: before.find(([, x]) => x.sleep)?.[1].sleep, weight: before.find(([, x]) => x.weight)?.[1].weight }
  }, [days, day])
}

/** How each dial looks, and how its number is saved. */
const dial = (what: 'sleep' | 'weight') =>
  what === 'sleep'
    ? { label: 'Sleep', unit: 'h', min: 0, max: 16, step: 0.25, major: 1 }
    : metric()
      ? { label: 'Weight', unit: 'kg', min: 30, max: 205, step: 0.5, major: 5 }
      : { label: 'Weight', unit: 'lb', min: 70, max: 450, step: 0.5, major: 5 }
const show = (what: 'sleep' | 'weight', n: number) => (what === 'weight' ? body(n) : n)
const save = (what: 'sleep' | 'weight', n: number) => (what === 'weight' ? fromBody(n) : n)

/** A dial that saves by itself, for places where it stays on screen. */
export function DayDial({ day, what }: { day: Day; what: 'sleep' | 'weight' }) {
  const value = useStore((s) => s.days[day]?.[what])
  const goal = useStore((s) => s.goals.sleep)
  const recent = useRecent(day)
  const [ask, setAsk] = useState(false)
  const shown = value === undefined ? undefined : show(what, value)
  const start = show(what, recent[what] ?? (what === 'sleep' ? goal : 160))
  const keep = (n: number) => set(day, what, save(what, n))
  return (
    <>
      <Dial key={lb()} {...dial(what)} value={shown} start={start} onSet={keep} onType={() => setAsk(true)} />
      {ask && (
        <AskSheet
          kind={what}
          current={shown ?? start}
          onClose={() => setAsk(false)}
          onSave={(n) => {
            keep(n)
            setAsk(false)
          }}
        />
      )}
    </>
  )
}

/** The same dial as a question: turn it, then say yes. */
export function AskDial({ day, what }: { day: Day; what: 'sleep' | 'weight' }) {
  const goal = useStore((s) => s.goals.sleep)
  const recent = useRecent(day)
  const [n, setN] = useState(() => show(what, recent[what] ?? (what === 'sleep' ? goal : 160)))
  const [ask, setAsk] = useState(false)
  const keep = (x: number) => set(day, what, save(what, x))
  return (
    <>
      <div className="-mx-1">
        <Dial big {...dial(what)} value={n} start={n} onSet={setN} onType={() => setAsk(true)} />
      </div>
      <Button className="mt-5 w-full" onClick={() => keep(n)}>
        Save {n} {dial(what).unit}
      </Button>
      {ask && (
        <AskSheet
          kind={what}
          current={n}
          onClose={() => setAsk(false)}
          onSave={(x) => {
            setAsk(false)
            keep(x)
          }}
        />
      )}
    </>
  )
}

export function Water({ day, title }: { day: Day; title?: boolean }) {
  const water = useStore((s) => s.days[day]?.water ?? 0)
  const goal = useStore((s) => s.goals.water)
  return (
    <>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        {title && <h2 className="font-semibold">Water</h2>}
        <p className="text-sub text-ink-2">
          <b className="text-head font-bold text-ink">
            <Num value={asDrink(water)} />
          </b>{' '}
          of {asDrink(goal)} {drink()}
        </p>
      </div>
      <Rope value={water} goal={goal} label="Water" />
      <div className="mt-4 grid grid-cols-4 gap-2">
        {(metric() ? [250, 350, 500, 750] : [8, 12, 16, 24]).map((n) => (
          <Button
            key={n}
            look="soft"
            className="min-h-13 px-0"
            aria-label={`Add ${n} ${metric() ? 'milliliters' : 'ounces'} of water`}
            onClick={() => change(day, `${n} ${drink()} of water`, (d) => ({ ...d, water: (d.water ?? 0) + fromWater(n) }))}
          >
            +{n}
          </Button>
        ))}
      </div>
    </>
  )
}

export function Habits({ day }: { day: Day }) {
  const habits = useStore((s) => s.habits)
  const done = useStore((s) => s.days[day]?.habits)
  const toggle = (id: string) =>
    updateDay(day, (d) => ({ ...d, habits: d.habits?.includes(id) ? d.habits.filter((h) => h !== id) : [...(d.habits ?? []), id] }))
  return (
    <div className="flex flex-wrap gap-2">
      {habits.map((h) => {
        const on = !!done?.includes(h.id)
        return (
          <button
            key={h.id}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(h.id)}
            className={cn(
              'tap flex min-h-12 items-center gap-2 rounded-full pr-5 pl-4 font-semibold',
              on ? 'bg-rope text-on-rope' : 'bg-surface',
            )}
          >
            <span className={cn('grid size-5 place-items-center rounded-full', !on && 'border-2 border-ink-3')}>
              {on && <Check size={19} strokeWidth={3.2} aria-hidden />}
            </span>
            {h.name}
          </button>
        )
      })}
    </div>
  )
}

export function Feel({ day, what }: { day: Day; what: 'mood' | 'energy' }) {
  const value = useStore((s) => s.days[day]?.[what])
  return (
    <Scale5
      name={what === 'mood' ? 'Mood' : 'Energy'}
      ends={what === 'mood' ? ['Low', 'Great'] : ['Drained', 'Full']}
      value={value}
      onPick={(v) => updateDay(day, (d) => ({ ...d, [what]: d[what] === v ? undefined : v }))}
    />
  )
}
function Scale5({
  name,
  ends,
  value,
  onPick,
}: {
  name: string
  ends: [string, string]
  value: number | undefined
  onPick: (v: number) => void
}) {
  return (
    <div role="radiogroup" aria-label={name} className="flex items-center gap-2 py-1.5">
      <span className="w-16 shrink-0 font-semibold">{name}</span>
      {[1, 2, 3, 4, 5].map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          aria-label={`${v} of 5${v === 1 ? `, ${ends[0]}` : v === 5 ? `, ${ends[1]}` : ''}`}
          onClick={() => onPick(v)}
          className={cn('tap h-11 min-w-0 flex-1 rounded-control font-bold', value === v ? 'bg-rope text-on-rope' : 'bg-sunken text-ink-2')}
        >
          {v}
        </button>
      ))}
    </div>
  )
}
