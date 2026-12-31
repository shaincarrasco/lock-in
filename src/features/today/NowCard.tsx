import { AnimatePresence, motion } from 'motion/react'
import { Play } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { FOCUS_INFO, FOCUS_MUSCLES } from '../../data/plan.ts'
import { eventsOn } from '../../lib/calendar.ts'
import { type Day } from '../../lib/dates.ts'
import { queue, type Step } from '../../lib/now.ts'
import type { State } from '../../lib/schema.ts'
import { updateDay } from '../../lib/store.ts'
import { planFor } from '../../lib/training.ts'
import { bestSide, BodyMap } from '../../ui/BodyMap.tsx'
import { DayRing } from '../../ui/DayRing.tsx'
import { LockMark } from '../../ui/LockMark.tsx'
import { go, useNow } from '../../ui/hooks.ts'
import { Button, List } from '../../ui/kit.tsx'
import { addSaved } from '../food/actions.ts'
import { AddFood } from '../food/parts.tsx'
import { begin } from '../gym/actions.ts'
import { Courses, Task } from '../study/parts.tsx'
import { AskDial, Feel, Habits, Water } from './parts.tsx'
import { AtHome, SoreNote, whenWhere } from './workout.tsx'

/** What was put off today. Kept while the app is open, so a trip to another page does not ask again. */
let put: { day: Day; ids: string[] } = { day: '', ids: [] }

/** One thing at a time: whatever matters most right now, and nothing else. */
export function NowCard({ day, state }: { day: Day; state: State }) {
  const now = new Date(useNow(30_000))
  const steps = queue(state, day, now.getHours() * 60 + now.getMinutes())
  const [later, setLater] = useState(() => (put.day === day ? put.ids : []))
  useEffect(() => void (put = { day, ids: later }), [day, later])
  const step = steps.find((s) => !later.includes(s)) ?? 'clear'
  const waiting = steps.filter((s) => later.includes(s)).length
  return (
    <div className="flex min-h-80 flex-col">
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
          <Card step={step} day={day} state={state} waiting={waiting} min={now.getHours() * 60 + now.getMinutes()} />
          {step !== 'clear' && !(step === 'workout' && state.active) && (
            <Button look="plain" className="w-full text-ink-2" onClick={() => setLater((l) => [...l, step])}>
              Later
            </Button>
          )}
          {step === 'clear' && waiting > 0 && (
            <Button look="soft" className="mt-6 self-center" onClick={() => setLater([])}>
              {waiting === 1 ? '1 thing' : `${waiting} things`} you left for later
            </Button>
          )}
        </motion.section>
      </AnimatePresence>
    </div>
  )
}

function Ask({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <>
      <h2 className="wide text-large font-extrabold">{title}</h2>
      {text && <p className="mt-2 text-ink-2">{text}</p>}
      <div className="mt-auto pt-6">{children}</div>
    </>
  )
}

function Card({ step, day, state: s, waiting, min }: { step: Step | 'clear'; day: Day; state: State; waiting: number; min: number }) {
  if (step === 'workout') return <WorkoutNow day={day} state={s} min={min} />
  if (step === 'sleep')
    return (
      <Ask title="How long did you sleep?">
        <AskDial day={day} what="sleep" />
      </Ask>
    )
  if (step === 'weight')
    return (
      <Ask title="What do you weigh?">
        <AskDial day={day} what="weight" />
      </Ask>
    )
  if (step === 'water')
    return (
      <Ask title="Drink some water.">
        <Water day={day} />
      </Ask>
    )
  if (step === 'food')
    return (
      <Ask title="What did you eat?">
        <AddFood day={day} />
      </Ask>
    )
  if (step === 'stack') {
    const took = new Set(s.foods.filter((f) => f.date === day).map((f) => f.ref))
    const left = s.saved.filter((f) => f.supplement && !took.has(f.id))
    return (
      <Ask title="Take your supplements." text={left.map((f) => f.name).join(', ')}>
        <Button className="w-full" onClick={() => left.forEach((f) => addSaved(day, f))}>
          {left.length > 1 ? 'Took them all' : 'Took it'}
        </Button>
      </Ask>
    )
  }
  if (step === 'habits')
    return (
      <Ask title="Did you do these?">
        <Habits day={day} />
      </Ask>
    )
  if (step === 'study')
    return (
      <Ask title="Time to study.">
        <Courses onEdit={() => go('study')} />
      </Ask>
    )
  if (step === 'tasks')
    return (
      <Ask title="Due today.">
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
      <Ask title="Anything sore?">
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
      <Ask title="Loosen up." text="A few easy moves for what is sore.">
        <Button className="w-full" onClick={() => go('recover')}>
          See the moves
        </Button>
      </Ask>
    )
  }
  if (step === 'mood')
    return (
      <Ask title="How do you feel?">
        <Feel day={day} what="mood" />
      </Ask>
    )
  const done = planFor(day, s).done
  return (
    <div className="flex flex-col items-center text-center">
      <DayRing now={min} events={eventsOn(s.events, day)} className="w-75 short:w-60">
        <LockMark closed={!waiting} className="h-38 short:h-28" />
      </DayRing>
      <h2 className="wide mt-4 text-[2.75rem] leading-[1.05] font-extrabold">{waiting ? 'All quiet.' : 'Locked in.'}</h2>
      <p className="mt-2 text-ink-2">{done ? `${FOCUS_INFO[done.focus].name} is done. ` : ''}Nothing to do right now.</p>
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
      <DayRing now={min} events={eventsOn(s.events, day)} className="mx-auto w-75 short:w-58">
        <BodyMap main={MUSCLES[focus]} also={NONE} side={bestSide(MUSCLES[focus])} className="h-50 short:h-38" />
      </DayRing>
      <h2 className="wide mt-3 text-center text-[3.5rem] leading-none font-extrabold short:mt-1 short:text-[3rem]">
        {FOCUS_INFO[focus].name}
      </h2>
      <p className="mt-2 text-center text-ink-2">{s.active ? `${sets} sets in. Keep going.` : whenWhere(plan)}</p>
      {!s.active && <SoreNote focus={focus} gym={plan.gym} day={day} state={s} />}
      <Button className="mt-5 min-h-15 w-full text-title" onClick={() => (s.active ? go('workout') : begin(focus, plan.gym))}>
        <Play size={20} fill="currentColor" aria-hidden />
        {s.active ? 'Resume' : 'Start'}
      </Button>
      {!s.active && <AtHome focus={focus} className="mt-1 w-full" />}
    </>
  )
}
