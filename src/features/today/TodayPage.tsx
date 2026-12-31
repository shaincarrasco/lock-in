import { ArrowUp, Check, ChevronRight, Dumbbell, Play, Settings2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { gymById } from '../../data/gyms.ts'
import { KCAL, PROTEIN, total } from '../../data/nutrients.ts'
import { FOCUS_INFO } from '../../data/plan.ts'
import { nextEvent } from '../../lib/calendar.ts'
import { clock, duration, longDate, timeOf, type Day } from '../../lib/dates.ts'
import { missing } from '../../lib/nags.ts'
import { parseQuick } from '../../lib/quicklog.ts'
import type { DayLog, State } from '../../lib/schema.ts'
import { getState, newId, updateDay, useStore } from '../../lib/store.ts'
import { undoDay } from '../../lib/undo.ts'
import { planFor } from '../../lib/training.ts'
import { cn } from '../../ui/cn.ts'
import { go, useNow, useToday } from '../../ui/hooks.ts'
import { Dial } from '../../ui/Dial.tsx'
import { Button, Field, IconButton, List, Num, Page, Rope, Row, Section, TextButton } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { SettingsSheet } from '../settings/SettingsSheet.tsx'
import { addSaved } from '../food/actions.ts'
import { CustomFoodSheet } from '../food/CustomFoodSheet.tsx'
import { AddFood, Stack } from '../food/parts.tsx'
import { begin } from '../gym/actions.ts'
import { Courses, Running, Task } from '../study/parts.tsx'
import { CourseSheet, TaskSheet } from '../study/StudyPage.tsx'
import { activity, Consistency } from './Consistency.tsx'

const change = (day: Day, message: string, f: (d: DayLog) => DayLog, id?: string) => {
  const before = getState().days[day] ?? {}
  const after = f(before)
  updateDay(day, () => after)
  toast(message, { ...(id && { id }), action: { label: 'Undo', onClick: () => updateDay(day, (now) => undoDay(before, after, now)) } })
}
/** One toast for each dial, so turning it back and forth never stacks them. */
const set = (day: Day, what: 'sleep' | 'weight', n: number) =>
  change(day, what === 'sleep' ? `Slept ${n} h` : `Weight ${n} lb`, (d) => ({ ...d, [what]: n }), what)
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
  const [ask, setAsk] = useState<'sleep' | 'weight' | null>(null)
  const [sheet, setSheet] = useState<'supplement' | 'task' | 'course' | null>(null)
  const [line, setLine] = useState('')
  const log = s.days[day] ?? {}
  const eaten = useMemo(() => total(s.foods.filter((f) => f.date === day).map((f) => f.amounts)).sum, [s.foods, day])
  const data = useMemo(() => activity(s), [s])
  const recent = useMemo(() => {
    const before = Object.entries(s.days)
      .filter(([d]) => d < day)
      .sort(([a], [b]) => b.localeCompare(a))
    return { sleep: before.find(([, x]) => x.sleep)?.[1].sleep, weight: before.find(([, x]) => x.weight)?.[1].weight }
  }, [s.days, day])
  const tasks = s.tasks.filter((t) => !t.done).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'))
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
      <ToLog day={day} state={s} />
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

      <section id="log-sleep" aria-label="Sleep and weight" className="mt-3 scroll-mt-20 divide-y divide-line rounded-card bg-surface">
        <div className="pt-2 pb-1">
          <Dial
            label="Sleep"
            unit="h"
            min={0}
            max={16}
            step={0.25}
            major={1}
            value={log.sleep}
            start={recent.sleep ?? s.goals.sleep}
            onSet={(n) => set(day, 'sleep', n)}
            onType={() => setAsk('sleep')}
          />
        </div>
        <div id="log-weight" className="scroll-mt-40 pt-2 pb-1">
          <Dial
            label="Weight"
            unit="lb"
            min={70}
            max={450}
            step={0.5}
            major={5}
            value={log.weight}
            start={recent.weight ?? 160}
            onSet={(n) => set(day, 'weight', n)}
            onType={() => setAsk('weight')}
          />
        </div>
      </section>

      <section id="log-water" aria-label="Water" className="mt-3 scroll-mt-20 rounded-card bg-surface p-4">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="font-semibold">Water</h2>
          <p className="text-sub text-ink-2">
            <b className="text-head font-bold text-ink">
              <Num value={log.water ?? 0} />
            </b>{' '}
            of {s.goals.water} oz
          </p>
        </div>
        <Rope value={log.water ?? 0} goal={s.goals.water} label="Water" />
        <div className="mt-4 grid grid-cols-4 gap-2">
          {[8, 12, 16, 24].map((oz) => (
            <Button
              key={oz}
              look="soft"
              className="px-0"
              aria-label={`Add ${oz} ounces of water`}
              onClick={() => change(day, `${oz} oz of water`, (d) => ({ ...d, water: (d.water ?? 0) + oz }))}
            >
              +{oz}
            </Button>
          ))}
        </div>
      </section>

      <Section
        id="log-food"
        title="Food"
        action={
          <TextButton onClick={() => go('food')}>
            {Math.round(eaten[KCAL]!).toLocaleString('en-US')} calories
            <ChevronRight size={17} aria-hidden />
          </TextButton>
        }
      >
        <div className="grid grid-cols-2 gap-4 rounded-card bg-surface p-4">
          {(
            [
              ['Calories', eaten[KCAL]!, s.goals.kcal, ''],
              ['Protein', eaten[PROTEIN]!, s.goals.protein, ' g'],
            ] as const
          ).map(([name, value, goal, unit]) => (
            <div key={name}>
              <p className="mb-2 text-sub text-ink-2">
                <b className="font-semibold text-ink">{name}</b> {Math.max(0, Math.round(goal - value)).toLocaleString('en-US')}
                {unit} left
              </p>
              <Rope thin value={value} goal={goal} label={name} />
            </div>
          ))}
        </div>
        <AddFood day={day} />
      </Section>

      <Section id="log-stack" title="Supplements" action={<TextButton onClick={() => setSheet('supplement')}>New</TextButton>}>
        {s.saved.some((f) => f.supplement) ? (
          <Stack day={day} />
        ) : (
          <p className="text-ink-2">Add what you take once. After that it is one tap a day.</p>
        )}
      </Section>

      {s.habits.length > 0 && (
        <Section id="log-habits" title="Habits">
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

      <Section id="log-study" title="Study" action={<TextButton onClick={() => setSheet('course')}>New</TextButton>}>
        <Running />
        {s.courses.length ? (
          <Courses onEdit={() => go('study')} />
        ) : (
          <p className="text-ink-2">Add a class, then press play when you start.</p>
        )}
      </Section>

      <Section id="log-tasks" title="To do" action={<TextButton onClick={() => setSheet('task')}>New</TextButton>}>
        {tasks.length ? (
          <List>
            {tasks.slice(0, 6).map((t) => (
              <Task key={t.id} task={t} />
            ))}
          </List>
        ) : (
          <p className="text-ink-2">Nothing waiting.</p>
        )}
        {tasks.length > 6 && (
          <Button look="plain" className="mt-1" onClick={() => go('study')}>
            See all {tasks.length}
          </Button>
        )}
      </Section>

      <Section id="log-mood" title="How do you feel?">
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

      {sheet === 'task' && <TaskSheet onClose={() => setSheet(null)} />}
      {sheet === 'course' && <CourseSheet course={null} onClose={() => setSheet(null)} />}
      <CustomFoodSheet
        supplement
        open={sheet === 'supplement'}
        onClose={() => setSheet(null)}
        onSaved={(f) => {
          addSaved(day, f)
          setSheet(null)
        }}
      />
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
      {ask && (
        <AskSheet
          kind={ask}
          current={ask === 'weight' ? (log.weight ?? recent.weight) : log.sleep}
          onClose={() => setAsk(null)}
          onSave={(n) => {
            set(day, ask, n)
            setAsk(null)
          }}
        />
      )}
    </Page>
  )
}

/** What is missing right now. Tapping one scrolls to it. */
function ToLog({ day, state }: { day: Day; state: State }) {
  const now = new Date(useNow(30_000))
  const list = missing(state, day, now.getHours() * 60 + now.getMinutes())
  if (!list.length) return null
  return (
    <div role="group" aria-label="Still to log" className="no-bar -mx-5 mb-4 flex gap-2 overflow-x-auto px-5">
      {list.map((m) => (
        <button
          key={m.id}
          type="button"
          aria-label={`Log ${m.short}`}
          onClick={() => {
            const el = document.getElementById(`log-${m.id}`)
            el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
          }}
          className="tap flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-surface pr-4 pl-3 text-sub font-semibold"
        >
          <span aria-hidden className="tape h-4 w-1.5" />
          {m.short}
        </button>
      ))}
    </div>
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
    <section id="log-workout" aria-label="Workout" className="flex items-center justify-between gap-3 rounded-card bg-surface p-5">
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
  kind: 'sleep' | 'weight'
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
