import { AnimatePresence, motion } from 'motion/react'
import { Play } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { FOCUS_INFO, FOCUS_MUSCLES } from '../../data/plan.ts'
import { eventsOn } from '../../lib/calendar.ts'
import { type Day } from '../../lib/dates.ts'
import { queue, type Step } from '../../lib/now.ts'
import { missing } from '../../lib/nags.ts'
import type { State } from '../../lib/schema.ts'
import { updateDay } from '../../lib/store.ts'
import { planFor } from '../../lib/training.ts'
import { bestSide, BodyMap } from '../../ui/BodyMap.tsx'
import { cn } from '../../ui/cn.ts'
import { DayRing } from '../../ui/DayRing.tsx'
import { LockMark } from '../../ui/LockMark.tsx'
import { go, useNow } from '../../ui/hooks.ts'
import { Button, List } from '../../ui/kit.tsx'
import { addSaved } from '../food/actions.ts'
import { AddFood } from '../food/parts.tsx'
import { begin } from '../gym/actions.ts'
import { Courses, Task } from '../study/parts.tsx'
import { Push } from './Push.tsx'
import { AskDial, Feel, Habits, Water } from './parts.tsx'
import { AtHome, SoreNote, whenWhere } from './workout.tsx'

/** What was skipped today, and what was picked. Kept while the app is open, so a trip to another page changes nothing. */
let put: { day: Day; ids: Step[]; pick: Step | null } = { day: '', ids: [], pick: null }

/** One thing at a time, the most useful first. Every other thing is one tap away above it, in any order. */
export function NowCard({ day, state }: { day: Day; state: State }) {
  const now = new Date(useNow(30_000))
  const min = now.getHours() * 60 + now.getMinutes()
  const steps = queue(state, day, min)
  const [later, setLater] = useState(() => (put.day === day ? put.ids : []))
  const [pick, setPick] = useState(() => (put.day === day ? put.pick : null))
  useEffect(() => void (put = { day, ids: later, pick }), [day, later, pick])
  const step = steps.find((s) => s === pick) ?? steps.find((s) => !later.includes(s)) ?? 'clear'
  const names = new Map(missing(state, day, min).map((m) => [m.id, m.short]))
  const chips = steps.map((id) => ({ id, name: names.get(id) ?? 'Workout' }))
  return (
    <div className="flex min-h-80 flex-col">
      {chips.length > 1 && <AnyOrder chips={chips} at={step} onPick={setPick} />}
      <AnimatePresence mode="wait" initial={false}>
        <motion.section
          key={step}
          aria-label="Now"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
          className="flex flex-1 flex-col"
        >
          <Card step={step} day={day} state={state} waiting={steps.length} min={min} />
          {step !== 'clear' && !(step === 'workout' && state.active) && (
            <Button
              look="plain"
              className="w-full text-ink-2"
              onClick={() => {
                setLater((l) => [...l, step])
                setPick(null)
              }}
            >
              Skip for now
            </Button>
          )}
        </motion.section>
      </AnimatePresence>
    </div>
  )
}

/** Everything still open today. Tape marks the one on screen. */
function AnyOrder({ chips, at, onPick }: { chips: { id: Step; name: string }[]; at: Step | 'clear'; onPick: (id: Step) => void }) {
  return (
    <div role="group" aria-label="Log any of these, in any order" className="mb-4 short:mb-3">
      <p aria-hidden className="mb-2 text-sub text-ink-2">
        Pick any, in any order
      </p>
      <div className="no-bar -mx-5 flex gap-2 overflow-x-auto px-5">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={c.id === at}
            onClick={() => onPick(c.id)}
            className={cn(
              'tap relative flex min-h-11 shrink-0 items-center rounded-full px-4 text-sub font-semibold',
              c.id === at ? 'bg-sunken text-ink' : 'bg-surface text-ink-2',
            )}
          >
            {c.name}
            {c.id === at && <span aria-hidden className="tape absolute bottom-1 left-1/2 h-1 w-5 -translate-x-1/2" />}
          </button>
        ))}
      </div>
    </div>
  )
}

function Ask({ title, text, push, children }: { title: string; text?: string; push?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <h2 className="wide text-large font-extrabold">{title}</h2>
      {text && <p className="mt-2 text-ink-2">{text}</p>}
      {push}
      <div className="mt-auto pt-6">{children}</div>
    </>
  )
}

function Card({ step, day, state: s, waiting, min }: { step: Step | 'clear'; day: Day; state: State; waiting: number; min: number }) {
  const line = step === 'clear' ? null : <Push day={day} about={step} className="mt-2 short:hidden" />
  if (step === 'workout') return <WorkoutNow day={day} state={s} min={min} />
  if (step === 'sleep')
    return (
      <Ask push={line} title="How long did you sleep?">
        <AskDial day={day} what="sleep" />
      </Ask>
    )
  if (step === 'weight')
    return (
      <Ask push={line} title="What do you weigh?">
        <AskDial day={day} what="weight" />
      </Ask>
    )
  if (step === 'water')
    return (
      <Ask push={line} title="Drink some water.">
        <Water day={day} />
      </Ask>
    )
  if (step === 'food')
    return (
      <Ask push={line} title="What did you eat?">
        <AddFood day={day} />
      </Ask>
    )
  if (step === 'stack') {
    const took = new Set(s.foods.filter((f) => f.date === day).map((f) => f.ref))
    const left = s.saved.filter((f) => f.supplement && !took.has(f.id))
    return (
      <Ask push={line} title="Take your supplements." text={left.map((f) => f.name).join(', ')}>
        <Button className="w-full" onClick={() => left.forEach((f) => addSaved(day, f))}>
          {left.length > 1 ? 'Took them all' : 'Took it'}
        </Button>
      </Ask>
    )
  }
  if (step === 'habits')
    return (
      <Ask push={line} title="Did you do these?">
        <Habits day={day} />
      </Ask>
    )
  if (step === 'study')
    return (
      <Ask push={line} title="Time to study.">
        <Courses onEdit={() => go('study')} />
      </Ask>
    )
  if (step === 'tasks')
    return (
      <Ask push={line} title="Due today.">
        <List>
          {s.tasks
            .filter((t) => !t.done && t.due && t.due <= day)
            .slice(0, 3)
            .map((t) => (
              <Task key={t.id} task={t} />
            ))}
        </List>
      </Ask>
    )
  if (step === 'sore') {
    const sore = s.days[day]?.sore
    return sore === undefined ? (
      <Ask push={line} title="Anything sore?">
        <div className="grid grid-cols-2 gap-3">
          <Button look="soft" className="min-h-16" onClick={() => updateDay(day, (d) => ({ ...d, sore: [] }))}>
            No
          </Button>
          <Button className="min-h-16" onClick={() => go('recover')}>
            Yes
          </Button>
        </div>
      </Ask>
    ) : (
      <Ask push={line} title="Loosen up." text="A few easy moves for what is sore.">
        <Button className="w-full" onClick={() => go('recover')}>
          See the moves
        </Button>
      </Ask>
    )
  }
  if (step === 'mood')
    return (
      <Ask push={line} title="How do you feel?">
        <Feel day={day} what="mood" />
      </Ask>
    )
  const done = planFor(day, s).done
  return (
    <div className="flex flex-col items-center text-center">
      <DayRing now={min} events={eventsOn(s.events, day)} className="w-64 short:w-44">
        <LockMark closed={!waiting} className="h-32 short:h-20" />
      </DayRing>
      <h2 className="wide mt-4 text-[2.75rem] leading-[1.05] font-extrabold">{waiting ? 'All quiet.' : 'Locked in.'}</h2>
      <p className="mt-2 text-ink-2">{done ? `${FOCUS_INFO[done.focus].name} is done. ` : ''}Nothing to do right now.</p>
      <Push day={day} about={waiting ? 'rest' : 'clear'} className="mt-3 font-semibold" />
    </div>
  )
}

const MUSCLES = { push: new Set(FOCUS_MUSCLES.push), pull: new Set(FOCUS_MUSCLES.pull), legs: new Set(FOCUS_MUSCLES.legs) }
const NONE = new Set<string>()
function WorkoutNow({ day, state: s, min }: { day: Day; state: State; min: number }) {
  const plan = planFor(day, s)
  const focus = s.active?.focus ?? plan.focus
  if (!focus) return null
  const sets = s.active?.entries.reduce((t, e) => t + e.done.length, 0)
  return (
    <>
      {/* The dial takes the room that is left, so Start always clears the app bar. */}
      <DayRing
        now={min}
        events={eventsOn(s.events, day)}
        className="@container mx-auto w-[clamp(8rem,100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-36rem,15rem)]"
      >
        <BodyMap main={MUSCLES[focus]} also={NONE} side={bestSide(MUSCLES[focus])} className="h-[67cqw]" />
      </DayRing>
      <h2 className="wide mt-2 text-center text-[3.25rem] leading-none font-extrabold short:mt-0 short:text-[2.5rem]">
        {FOCUS_INFO[focus].name}
      </h2>
      <p className="mt-1.5 text-center text-ink-2 short:mt-1">
        {s.active ? `${sets} sets in. Keep going.` : `${FOCUS_INFO[focus].muscles}`}
      </p>
      {!s.active && <p className="text-center text-sub text-ink-2">{whenWhere(plan)}</p>}
      {!s.active && <Push day={day} about="workout" className="mt-3 text-center font-semibold short:mt-2" />}
      {!s.active && <SoreNote focus={focus} gym={plan.gym} day={day} state={s} />}
      <Button
        className="mt-4 min-h-15 w-full text-title short:mt-3 short:min-h-13"
        onClick={() => (s.active ? go('workout') : begin(focus, plan.gym))}
      >
        <Play size={20} fill="currentColor" aria-hidden />
        {s.active ? 'Resume' : 'Start'}
      </Button>
      {!s.active && <AtHome focus={focus} className="mt-1 w-full" />}
    </>
  )
}
