import { ArrowUp, ChevronRight } from 'lucide-react'
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { KCAL, PROTEIN, total } from '../../data/nutrients.ts'
import { isSpot, SPOT_NAMES } from '../../data/recovery.ts'
import type { Day } from '../../lib/dates.ts'
import { partOrder, type Part } from '../../lib/layout.ts'
import { queue } from '../../lib/now.ts'
import { missing } from '../../lib/nags.ts'
import type { State } from '../../lib/schema.ts'
import { planFor } from '../../lib/training.ts'
import { useStore } from '../../lib/store.ts'
import { go, useNow } from '../../ui/hooks.ts'
import { Button, List, Rope, Row, Section, TextButton } from '../../ui/kit.tsx'
import { addSaved } from '../food/actions.ts'
import { CustomFoodSheet } from '../food/CustomFoodSheet.tsx'
import { AddFood, Stack } from '../food/parts.tsx'
import { Courses, Running, Task } from '../study/parts.tsx'
import { CourseSheet, TaskSheet } from '../study/StudyPage.tsx'
import { activity, Consistency } from './Consistency.tsx'
import { DaySoFar } from './DaySoFar.tsx'
import { quickLog } from './log.ts'
import { Push } from './Push.tsx'
import { DayDial, Feel, Habits, Water } from './parts.tsx'
import { WorkoutCard } from './WorkoutCard.tsx'

/** Everything about one day on one scroll. */
export function Full({ day, today, onPick }: { day: Day; today: Day; onPick: (d: Day) => void }) {
  const s = useStore((x) => x)
  const [sheet, setSheet] = useState<'supplement' | 'task' | 'course' | null>(null)
  const log = s.days[day] ?? {}
  const now = day === today
  const eaten = useMemo(() => total(s.foods.filter((f) => f.date === day).map((f) => f.amounts)).sum, [s.foods, day])
  const data = useMemo(() => activity(s), [s])
  const tasks = s.tasks.filter((t) => !t.done).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'))
  const sore = log.sore?.filter(isSpot).map((x) => SPOT_NAMES[x])

  /** Each part of the day. Only the ones that are on get drawn. */
  const part: Record<Part, ReactNode> = {
    workout: <WorkoutCard day={day} now={now} state={s} />,
    sleep: (
      <section id="log-sleep" aria-label="Sleep" className="mt-3 scroll-mt-20 rounded-card bg-surface pt-2 pb-1 first:mt-0">
        <DayDial day={day} what="sleep" />
      </section>
    ),
    weight: (
      <section id="log-weight" aria-label="Weight" className="mt-3 scroll-mt-20 rounded-card bg-surface pt-2 pb-1 first:mt-0">
        <DayDial day={day} what="weight" />
      </section>
    ),
    water: (
      <section id="log-water" aria-label="Water" className="mt-3 scroll-mt-20 rounded-card bg-surface p-4">
        <Water day={day} title />
      </section>
    ),
    food: (
      <Section
        id="log-food"
        title="Food"
        action={
          <TextButton onClick={() => go(now ? 'food' : `food?day=${day}`)}>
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
    ),
    stack: (
      <Section id="log-stack" title="Supplements" action={<TextButton onClick={() => setSheet('supplement')}>New</TextButton>}>
        {s.saved.some((f) => f.supplement) ? (
          <Stack day={day} />
        ) : (
          <p className="text-ink-2">Add what you take once. After that it is one tap a day.</p>
        )}
      </Section>
    ),
    habits: s.habits.length > 0 && (
      <Section id="log-habits" title="Habits">
        <Habits day={day} />
      </Section>
    ),
    study: now && (
      <Section id="log-study" title="Study" action={<TextButton onClick={() => setSheet('course')}>New</TextButton>}>
        <Running />
        {s.courses.length ? (
          <Courses onEdit={() => go('study')} />
        ) : (
          <p className="text-ink-2">Add a class, then press play when you start.</p>
        )}
      </Section>
    ),
    tasks: now && (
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
    ),
    mood: (
      <Section id="log-mood" title="How do you feel?">
        <div className="rounded-card bg-surface px-4 py-2">
          <Feel day={day} what="mood" />
          <Feel day={day} what="energy" />
        </div>
      </Section>
    ),
    sore: now && (
      <div id="log-sore" className="mt-3 scroll-mt-20">
        <List>
          <Row title="Sore anywhere?" trail={sore ? sore.join(', ') || 'Nothing' : 'Add'} chevron onClick={() => go('recover')} />
        </List>
      </div>
    ),
    notes: (
      <Section title="Anything else">
        <QuickLine day={day} />
      </Section>
    ),
    history: (
      <>
        <DaySoFar day={day} state={s} log={log} />
        <Section title="Last 14 weeks">
          <Consistency day={day} today={today} data={data} onPick={onPick} />
        </Section>
      </>
    ),
  }
  const shown = partOrder(s.parts).filter((id) => !s.parts.off.includes(id))

  return (
    <>
      {now && <ToLog day={day} state={s} />}
      {now && <Lead day={day} state={s} />}
      {shown.map((id) => (
        <Fragment key={id}>{part[id]}</Fragment>
      ))}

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
    </>
  )
}

function QuickLine({ day }: { day: Day }) {
  const [line, setLine] = useState('')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        quickLog(line, day)
        setLine('')
      }}
      className="flex h-14 items-center gap-2 rounded-card border border-line bg-surface pr-1.5 pl-4 focus-within:outline-3 focus-within:outline-rope-ink"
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
        placeholder="Read 30 minutes"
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
  )
}

/** A push for whatever matters most right now. */
function Lead({ day, state }: { day: Day; state: State }) {
  const now = new Date(useNow(30_000))
  const top = queue(state, day, now.getHours() * 60 + now.getMinutes())[0]
  return !state.active && <Push day={day} about={top ?? (planFor(day, state).done ? 'clear' : 'rest')} className="mb-4 font-semibold" />
}

/** What is missing right now. Tapping one scrolls to it. */
function ToLog({ day, state }: { day: Day; state: State }) {
  const now = new Date(useNow(30_000))
  const list = missing(state, day, now.getHours() * 60 + now.getMinutes()).filter((m) => m.id !== 'workout')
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
          className="tap flex min-h-11 shrink-0 items-center rounded-full bg-surface px-4 text-sub font-semibold"
        >
          {m.short}
        </button>
      ))}
    </div>
  )
}
