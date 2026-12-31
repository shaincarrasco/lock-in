import { ArrowUp, Bed, Check, ChevronRight, Droplets, Dumbbell, Play, Scale, Settings2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { gymById } from '../../data/gyms.ts'
import { KCAL, PROTEIN, total } from '../../data/nutrients.ts'
import { FOCUS_INFO } from '../../data/plan.ts'
import { nextEvent } from '../../lib/calendar.ts'
import { clock, duration, longDate, timeOf, type Day } from '../../lib/dates.ts'
import { parseQuick } from '../../lib/quicklog.ts'
import type { DayLog, State } from '../../lib/schema.ts'
import { getState, newId, updateDay, useStore } from '../../lib/store.ts'
import { undoDay } from '../../lib/undo.ts'
import { planFor } from '../../lib/training.ts'
import { cn } from '../../ui/cn.ts'
import { go, useNow, useToday } from '../../ui/hooks.ts'
import { Button, Field, IconButton, List, Num, Page, Row, Section } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { SettingsSheet } from '../settings/SettingsSheet.tsx'
import { begin } from '../gym/actions.ts'
import { activity, Consistency } from './Consistency.tsx'

const change = (day: Day, message: string, f: (d: DayLog) => DayLog) => {
  const before = getState().days[day] ?? {}
  const after = f(before)
  updateDay(day, () => after)
  toast(message, { action: { label: 'Undo', onClick: () => updateDay(day, (now) => undoDay(before, after, now)) } })
}
export function quickLog(text: string, day: Day): void {
  const q = parseQuick(text)
  if (!q) return
  if (q.kind === 'water') change(day, `${q.oz} oz of water`, (d) => ({ ...d, water: (d.water ?? 0) + q.oz }))
  else if (q.kind === 'sleep') change(day, `Slept ${q.hours} h`, (d) => ({ ...d, sleep: q.hours }))
  else if (q.kind === 'weight') change(day, `Weight ${q.lb} lb`, (d) => ({ ...d, weight: q.lb }))
  else if (q.kind === 'mood' || q.kind === 'energy')
    change(day, `${q.kind === 'mood' ? 'Mood' : 'Energy'} ${q.value} of 5`, (d) => ({ ...d, [q.kind]: q.value }))
  else
    change(day, 'Added to your day', (d) => ({
      ...d,
      notes: [...(d.notes ?? []), { id: newId(), at: Date.now(), text: q.text.slice(0, 500), ...(q.minutes && { minutes: q.minutes }) }],
    }))
}

export function TodayPage() {
  const day = useToday()
  const s = useStore((x) => x)
  const [settings, setSettings] = useState(false)
  const [ask, setAsk] = useState<'sleep' | 'weight' | 'water' | null>(null)
  const [line, setLine] = useState('')
  const log = s.days[day] ?? {}
  const eaten = useMemo(() => total(s.foods.filter((f) => f.date === day).map((f) => f.amounts)).sum, [s.foods, day])
  const data = useMemo(() => activity(s), [s])
  const lastWeight = useMemo(
    () =>
      Object.entries(s.days)
        .filter(([d, x]) => d < day && x.weight)
        .sort(([a], [b]) => b.localeCompare(a))[0]?.[1].weight,
    [s.days, day],
  )
  const toggle = (id: string) =>
    updateDay(day, (d) => ({ ...d, habits: d.habits?.includes(id) ? d.habits.filter((h) => h !== id) : [...(d.habits ?? []), id] }))

  return (
    <Page
      title="Today"
      action={
        <IconButton label="Settings" onClick={() => setSettings(true)}>
          <Settings2 size={21} />
        </IconButton>
      }
    >
      <p className="-mt-4 mb-5 text-ink-2">{longDate(day)}</p>
      <WorkoutCard day={day} state={s} />
      <UpNext day={day} state={s} />

      <form
        onSubmit={(e) => {
          e.preventDefault()
          quickLog(line, day)
          setLine('')
        }}
        className="mt-3 flex h-14 items-center gap-2 rounded-card border border-line bg-surface pr-1.5 pl-4 focus-within:outline-3 focus-within:outline-rope-ink"
      >
        <label htmlFor="quick" className="sr-only">
          Log anything
        </label>
        <input
          id="quick"
          value={line}
          onChange={(e) => setLine(e.target.value)}
          enterKeyHint="done"
          autoComplete="off"
          maxLength={500}
          placeholder="slept 7.5, water 16, read 30m"
          className="h-full min-w-0 flex-1 bg-transparent outline-none"
        />
        <button
          type="submit"
          aria-label="Log it"
          disabled={!line.trim()}
          className="tap grid size-11 place-items-center rounded-control bg-rope text-on-rope"
        >
          <ArrowUp size={21} strokeWidth={2.6} />
        </button>
      </form>

      <div className="mt-3 grid grid-cols-3 gap-3">
        <Tile
          icon={<Droplets size={18} />}
          name="Water"
          value={log.water ?? 0}
          unit="oz"
          hint="Tap for +8"
          action="Add 8 ounces"
          onClick={() => change(day, '8 oz of water', (d) => ({ ...d, water: (d.water ?? 0) + 8 }))}
          fill={(log.water ?? 0) / s.goals.water}
        />
        <Tile
          icon={<Bed size={18} />}
          name="Sleep"
          value={log.sleep}
          unit="h"
          hint="Tap to add"
          action="Log sleep"
          onClick={() => setAsk('sleep')}
          fill={(log.sleep ?? 0) / s.goals.sleep}
        />
        <Tile
          icon={<Scale size={18} />}
          name="Weight"
          value={log.weight}
          unit="lb"
          hint="Tap to add"
          action="Log weight"
          onClick={() => setAsk('weight')}
        />
      </div>

      <button
        type="button"
        onClick={() => go('food')}
        className="tap mt-3 flex w-full items-center gap-4 rounded-card bg-surface p-4 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="font-semibold">Food</span>
          <span className="block text-sub text-ink-2">
            {Math.round(eaten[KCAL]!).toLocaleString('en-US')} of {s.goals.kcal.toLocaleString('en-US')} calories,{' '}
            {Math.round(eaten[PROTEIN]!)} of {s.goals.protein} g protein
          </span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden />
      </button>

      {s.habits.length > 0 && (
        <Section title="Habits">
          <div className="flex flex-wrap gap-2">
            {s.habits.map((h) => {
              const on = !!log.habits?.includes(h.id)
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
        </Section>
      )}

      <Section title="How do you feel?">
        <div className="rounded-card bg-surface px-4 py-2">
          <Scale5
            name="Mood"
            ends={['Low', 'Great']}
            value={log.mood}
            onPick={(v) => updateDay(day, (d) => ({ ...d, mood: d.mood === v ? undefined : v }))}
          />
          <Scale5
            name="Energy"
            ends={['Drained', 'Full']}
            value={log.energy}
            onPick={(v) => updateDay(day, (d) => ({ ...d, energy: d.energy === v ? undefined : v }))}
          />
        </div>
      </Section>

      <DaySoFar day={day} state={s} log={log} />
      <Section title="Last 14 weeks">
        <Consistency today={day} data={data} />
      </Section>

      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
      {ask && (
        <AskSheet
          kind={ask}
          current={ask === 'weight' ? (log.weight ?? lastWeight) : log.sleep}
          onClose={() => setAsk(null)}
          onSave={(n) => {
            change(day, ask === 'weight' ? `Weight ${n} lb` : `Slept ${n} h`, (d) => ({ ...d, [ask]: n }))
            setAsk(null)
          }}
        />
      )}
    </Page>
  )
}

function WorkoutCard({ day, state: s }: { day: Day; state: State }) {
  const plan = planFor(day, s)
  if (s.active) {
    const done = s.active.entries.reduce((t, e) => t + e.done.length, 0)
    return (
      <Hero title={FOCUS_INFO[s.active.focus].name} text={`In progress, ${done} sets logged`}>
        <Button className="min-w-32" onClick={() => go('workout')}>
          <Play size={18} fill="currentColor" aria-hidden />
          Resume
        </Button>
      </Hero>
    )
  }
  if (plan.done)
    return (
      <Hero
        title={`${FOCUS_INFO[plan.done.focus].name}, done`}
        text={`${plan.done.entries.reduce((t, e) => t + e.done.length, 0)} sets at ${gymById(plan.done.gym).short}`}
      >
        <span className="grid size-13 place-items-center rounded-full bg-rope text-on-rope">
          <Check size={26} strokeWidth={3} aria-hidden />
        </span>
      </Hero>
    )
  if (!plan.focus)
    return (
      <Hero title="Rest day" text="Got time anyway? A session is ready.">
        <Button look="soft" className="min-h-13" onClick={() => go('gym')}>
          <Dumbbell size={18} aria-hidden />
          Gym
        </Button>
      </Hero>
    )
  const focus = plan.focus
  return (
    <Hero
      title={FOCUS_INFO[focus].name}
      text={`${plan.event?.start ? `${clock(plan.event.start)} at ` : ''}${gymById(plan.gym).short}${plan.event?.optional ? ', optional' : ''}`}
    >
      <Button className="min-w-28" onClick={() => begin(focus, plan.gym)}>
        <Play size={18} fill="currentColor" aria-hidden />
        Start
      </Button>
    </Hero>
  )
}
function Hero({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <section aria-label="Workout" className="flex items-center justify-between gap-3 rounded-card bg-surface p-5">
      <div className="min-w-0">
        <h2 className="wide text-head font-extrabold">{title}</h2>
        <p className="mt-1 text-sub text-ink-2">{text}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </section>
  )
}
function UpNext({ day, state }: { day: Day; state: State }) {
  const now = new Date(useNow(30_000))
  const min = now.getHours() * 60 + now.getMinutes()
  const e = nextEvent(
    state.events.filter((x) => x.type !== 'workout'),
    day,
    min,
  )
  if (!e?.start) return null
  const [h, m] = e.start.split(':').map(Number)
  const wait = h! * 60 + m! - min
  return (
    <button
      type="button"
      onClick={() => go('calendar')}
      className="tap mt-3 flex w-full items-center gap-4 rounded-card bg-surface p-4 text-left"
    >
      <span aria-hidden className="tape h-9 w-1.5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{e.title}</span>
        <span className="block truncate text-sub text-ink-2">
          {clock(e.start)}
          {e.location && `, ${e.location}`}
        </span>
      </span>
      <span className="shrink-0 text-sub font-semibold">{wait <= 0 ? 'Now' : `in ${duration(wait)}`}</span>
    </button>
  )
}
function Tile({
  icon,
  name,
  value,
  unit,
  hint,
  action,
  onClick,
  fill,
}: {
  icon: React.ReactNode
  name: string
  value: number | undefined
  unit: string
  hint: string
  action: string
  onClick: () => void
  fill?: number
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap relative flex h-30 flex-col justify-between overflow-hidden rounded-card bg-surface p-3.5 text-left"
    >
      {!!fill && (
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 bg-rope-soft transition-[height] duration-500 ease-out"
          style={{ height: `${Math.min(1, fill) * 100}%` }}
        />
      )}
      <span className="relative flex items-center gap-1.5 text-sub font-semibold">
        <span className="text-rope-ink" aria-hidden>
          {icon}
        </span>
        {name}
      </span>
      <span className="relative">
        {value ? (
          <>
            <span className="text-head font-bold">
              <Num value={value} digits={1} />
            </span>{' '}
            <span className="text-sub text-ink-2">{unit}</span>
          </>
        ) : (
          <span className="text-sub text-ink-2">{hint}</span>
        )}
      </span>
      <span className="sr-only">. {action}</span>
    </button>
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

function DaySoFar({ day, state: s, log }: { day: Day; state: State; log: DayLog }) {
  const items = [
    ...s.sessions
      .filter((x) => x.date === day)
      .map((x) => ({
        id: x.id,
        at: x.endedAt ?? x.startedAt,
        title: `${FOCUS_INFO[x.focus].name} workout`,
        detail: duration(((x.endedAt ?? x.startedAt) - x.startedAt) / 60_000),
        note: false,
      })),
    ...(log.notes ?? []).map((n) => ({
      id: n.id,
      at: n.at,
      title: n.text,
      detail: n.minutes ? duration(n.minutes) : undefined,
      note: true,
    })),
  ].sort((a, b) => b.at - a.at)
  const study = s.studied.filter((x) => x.date === day).reduce((t, x) => t + x.minutes, 0)
  if (!items.length && !study) return null
  return (
    <Section title="Done today">
      <List>
        {study > 0 && <Row title="Studied" trail={duration(study)} />}
        {items.map((i) => (
          <Row
            key={i.id}
            title={i.title}
            detail={[timeOf(i.at)].map(clock)[0]}
            trail={
              <span className="flex items-center gap-1">
                {i.detail}
                {i.note && (
                  <button
                    type="button"
                    aria-label={`Delete ${i.title}`}
                    className="tap -mr-2 min-h-11 px-2 font-semibold text-bad"
                    onClick={() => change(day, 'Deleted', (d) => ({ ...d, notes: d.notes?.filter((n) => n.id !== i.id) }))}
                  >
                    Delete
                  </button>
                )}
              </span>
            }
          />
        ))}
      </List>
    </Section>
  )
}

function AskSheet({
  kind,
  current,
  onClose,
  onSave,
}: {
  kind: 'sleep' | 'weight' | 'water'
  current: number | undefined
  onClose: () => void
  onSave: (n: number) => void
}) {
  const [v, setV] = useState('')
  const max = kind === 'sleep' ? 24 : 1000
  const n = Number(v)
  const ok = v !== '' && n > 0 && n <= max
  return (
    <Sheet open onClose={onClose} title={kind === 'sleep' ? 'How long did you sleep?' : 'What do you weigh?'}>
      {kind === 'sleep' && (
        <div className="mb-4 grid grid-cols-4 gap-2">
          {[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5].map((h) => (
            <Button key={h} look="soft" className="h-13 bg-surface" onClick={() => onSave(h)}>
              {h} h
            </Button>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (ok) onSave(n)
        }}
        className="flex flex-col gap-4"
      >
        <Field
          label={kind === 'sleep' ? 'Or type hours' : 'Pounds'}
          type="number"
          inputMode="decimal"
          step="any"
          min={0}
          max={max}
          autoFocus={kind !== 'sleep'}
          placeholder={current ? String(current) : ''}
          value={v}
          onChange={(e) => setV(e.target.value)}
        />
        <Button type="submit" disabled={!ok}>
          Save
        </Button>
      </form>
    </Sheet>
  )
}
