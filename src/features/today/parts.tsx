import { Check } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Day } from '../../lib/dates.ts'
import { updateDay, useStore } from '../../lib/store.ts'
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

const DIALS = {
  sleep: { label: 'Sleep', unit: 'h', min: 0, max: 16, step: 0.25, major: 1 },
  weight: { label: 'Weight', unit: 'lb', min: 70, max: 450, step: 0.5, major: 5 },
} as const

/** A dial that saves by itself, for places where it stays on screen. */
export function DayDial({ day, what }: { day: Day; what: 'sleep' | 'weight' }) {
  const value = useStore((s) => s.days[day]?.[what])
  const goal = useStore((s) => s.goals.sleep)
  const recent = useRecent(day)
  const [ask, setAsk] = useState(false)
  return (
    <>
      <Dial
        {...DIALS[what]}
        value={value}
        start={recent[what] ?? (what === 'sleep' ? goal : 160)}
        onSet={(n) => set(day, what, n)}
        onType={() => setAsk(true)}
      />
      {ask && (
        <AskSheet
          kind={what}
          current={value ?? recent[what]}
          onClose={() => setAsk(false)}
          onSave={(n) => {
            set(day, what, n)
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
  const [n, setN] = useState(recent[what] ?? (what === 'sleep' ? goal : 160))
  const [ask, setAsk] = useState(false)
  return (
    <>
      <div className="-mx-1">
        <Dial big {...DIALS[what]} value={n} start={n} onSet={setN} onType={() => setAsk(true)} />
      </div>
      <Button className="mt-5 w-full" onClick={() => set(day, what, n)}>
        Save {n} {DIALS[what].unit}
      </Button>
      {ask && (
        <AskSheet
          kind={what}
          current={n}
          onClose={() => setAsk(false)}
          onSave={(x) => {
            setAsk(false)
            set(day, what, x)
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
            <Num value={water} />
          </b>{' '}
          of {goal} oz
        </p>
      </div>
      <Rope value={water} goal={goal} label="Water" />
      <div className="mt-4 grid grid-cols-4 gap-2">
        {[8, 12, 16, 24].map((oz) => (
          <Button
            key={oz}
            look="soft"
            className="min-h-13 px-0"
            aria-label={`Add ${oz} ounces of water`}
            onClick={() => change(day, `${oz} oz of water`, (d) => ({ ...d, water: (d.water ?? 0) + oz }))}
          >
            +{oz}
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
