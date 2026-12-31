import { useState } from 'react'
import { MUSCLE_NAMES } from '../../../data/exercises.ts'
import { FOCUS_INFO, FOCUSES, type Focus } from '../../../data/plan.ts'
import { WEEKDAYS } from '../../../lib/dates.ts'
import type { OwnMove, Train } from '../../../lib/schema.ts'
import { setState, useStore } from '../../../lib/store.ts'
import { cn } from '../../../ui/cn.ts'
import { Button, List, Row, Switch } from '../../../ui/kit.tsx'
import { Segmented } from '../../../ui/Segmented.tsx'
import { MoveSheet } from '../../gym/AddSheet.tsx'
import { Head } from './Head.tsx'

const HOW: { value: Train['how']; name: string; detail: string }[] = [
  { value: 'keys', name: 'Number pad', detail: 'Type the reps after each set' },
  { value: 'tap', name: 'One button', detail: 'It guesses your reps. Tap save, or nudge them first' },
  { value: 'list', name: 'Checklist', detail: 'The whole workout on one page. Tick each set' },
]

/** How a workout runs: how it is logged, how long it is, and what happens between sets. */
export function Workouts() {
  const s = useStore((x) => x)
  const [move, setMove] = useState<OwnMove | 'new' | null>(null)
  const set = (c: Partial<Train>) => setState((x) => ({ train: { ...x.train, ...c } }))
  const own = s.moves.filter((m) => !m.gone)
  return (
    <>
      <Head>How you log</Head>
      <div role="radiogroup" aria-label="How you log" className="divide-y divide-line overflow-hidden rounded-card bg-surface">
        {HOW.map((h) => {
          const on = s.train.how === h.value
          return (
            <button
              key={h.value}
              type="button"
              role="radio"
              aria-label={h.name}
              aria-checked={on}
              onClick={() => set({ how: h.value })}
              className="flex min-h-16 w-full items-center gap-3.5 px-4 py-2.5 text-left active:bg-sunken"
            >
              <span aria-hidden className={cn('size-6 shrink-0 rounded-full border-2', on ? 'border-[7px] border-rope' : 'border-ink-3')} />
              <span>
                <span className="block font-semibold">{h.name}</span>
                <span className="block text-sub text-ink-2">{h.detail}</span>
              </span>
            </button>
          )
        })}
      </div>

      <Head>How long</Head>
      <Segmented
        label="Workout length"
        value={s.train.length}
        onChange={(length) => set({ length })}
        options={[
          { value: 'short', label: 'Short' },
          { value: 'normal', label: 'Normal' },
          { value: 'long', label: 'Long' },
        ]}
      />
      <p className="mt-2 text-sub text-ink-2">
        {s.train.length === 'short'
          ? 'The main lifts only, 3 sets at most.'
          : s.train.length === 'long'
            ? 'One more set of everything.'
            : 'The full plan.'}{' '}
        Starts with your next workout.
      </p>

      <Head>Rest between sets</Head>
      <Segmented
        label="Rest"
        value={s.train.rest}
        onChange={(rest) => set({ rest })}
        options={[
          { value: 'off', label: 'No timer' },
          { value: 'short', label: 'Short' },
          { value: 'normal', label: 'Normal' },
          { value: 'long', label: 'Long' },
        ]}
      />
      <List className="mt-3">
        <Row
          title="Beep when rest is over"
          trail={<Switch label="Beep when rest is over" checked={s.train.sound} onChange={(sound) => set({ sound })} />}
        />
        <Row
          title="Move on by itself"
          detail="Shows the next exercise after your last set"
          trail={<Switch label="Move on by itself" checked={s.train.next} onChange={(next) => set({ next })} />}
        />
      </List>

      <Head>Your week</Head>
      <p className="mb-2.5 text-sub text-ink-2">Used when your calendar has no workouts that week.</p>
      <List>
        {WEEKDAYS.map((d, i) => (
          <Row
            key={d}
            title={d}
            trail={
              <select
                aria-label={d}
                value={s.week[i] ?? ''}
                onChange={(e) =>
                  setState((x) => ({ week: x.week.map((w, k) => (k === i ? ((e.target.value || null) as Focus | null) : w)) }))
                }
                className="h-11 rounded-control bg-sunken px-3 font-semibold text-ink"
              >
                <option value="">Rest</option>
                {FOCUSES.map((f) => (
                  <option key={f} value={f}>
                    {FOCUS_INFO[f].name}
                  </option>
                ))}
              </select>
            }
          />
        ))}
      </List>

      <Head>Your own exercises</Head>
      {own.length > 0 && (
        <List className="mb-3">
          {own.map((m) => (
            <Row key={m.id} title={m.name} detail={MUSCLE_NAMES[m.main as keyof typeof MUSCLE_NAMES]} chevron onClick={() => setMove(m)} />
          ))}
        </List>
      )}
      <Button look="soft" className="w-full" onClick={() => setMove('new')}>
        Make one
      </Button>
      {move && <MoveSheet {...(move !== 'new' && { move })} onClose={() => setMove(null)} onSaved={() => setMove(null)} />}
    </>
  )
}
