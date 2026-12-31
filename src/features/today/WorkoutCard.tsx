import { Check, Dumbbell, Play } from 'lucide-react'
import type { ReactNode } from 'react'
import { gymById } from '../../data/gyms.ts'
import { FOCUS_INFO, FOCUS_MUSCLES, type Focus } from '../../data/plan.ts'
import { eventsOn } from '../../lib/calendar.ts'
import type { Day } from '../../lib/dates.ts'
import type { State } from '../../lib/schema.ts'
import { planFor } from '../../lib/training.ts'
import { bestSide, BodyMap } from '../../ui/BodyMap.tsx'
import { DayRing } from '../../ui/DayRing.tsx'
import { go, useNow } from '../../ui/hooks.ts'
import { Button } from '../../ui/kit.tsx'
import { begin } from '../gym/actions.ts'
import { AtHome, SoreNote, takeOff, whenWhere } from './workout.tsx'

export function WorkoutCard({ day, now, state: s }: { day: Day; now: boolean; state: State }) {
  const plan = planFor(day, s)
  const clock = new Date(useNow(30_000))
  const ring = (inside: ReactNode) => (
    <DayRing small now={clock.getHours() * 60 + clock.getMinutes()} events={eventsOn(s.events, day)} className="-my-1 w-34 shrink-0">
      {inside}
    </DayRing>
  )
  const body = (focus: Focus) => {
    const main = new Set<string>(FOCUS_MUSCLES[focus])
    return ring(<BodyMap main={main} also={new Set()} side={bestSide(main)} className="h-24" />)
  }
  if (now && s.active) {
    const done = s.active.entries.reduce((t, e) => t + e.done.length, 0)
    return (
      <Hero title={FOCUS_INFO[s.active.focus].name} text={`In progress, ${done} sets logged`} ring={body(s.active.focus)}>
        <Button onClick={() => go('workout')}>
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
        ring={
          now ? (
            ring(<Check size={40} strokeWidth={3} className="text-rope-ink" aria-hidden />)
          ) : (
            <Check size={34} strokeWidth={3} className="shrink-0 text-rope-ink" aria-hidden />
          )
        }
      />
    )
  if (!now) return <Hero title="No workout" text="Nothing logged that day." />
  if (plan.focus && s.days[day]?.off)
    return (
      <Hero title="Day off" text="Nothing to do. Rest properly." ring={ring(null)}>
        <Button look="soft" className="min-h-13" onClick={() => takeOff(false)}>
          I want to train after all
        </Button>
      </Hero>
    )
  if (!plan.focus)
    return (
      <Hero title="Rest day" text="Got time anyway? A session is ready." ring={ring(null)}>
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
      text={whenWhere(plan)}
      ring={body(focus)}
      more={
        <>
          <SoreNote focus={focus} gym={plan.gym} day={day} state={s} />
          <AtHome focus={focus} className="-mb-2 mt-2 w-full" />
        </>
      }
    >
      <Button onClick={() => begin(focus, plan.gym)}>
        <Play size={18} fill="currentColor" aria-hidden />
        Start
      </Button>
    </Hero>
  )
}
/** The day as a dial beside what to train, with the one button under both. */
function Hero({
  title,
  text,
  children,
  more,
  ring,
}: {
  title: string
  text: string
  children?: ReactNode
  more?: ReactNode
  ring?: ReactNode
}) {
  return (
    <section id="log-workout" aria-label="Workout" className="rounded-card bg-surface p-5">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="wide text-large font-extrabold">{title}</h2>
          <p className="mt-1.5 text-sub text-ink-2">{text}</p>
        </div>
        {ring}
      </div>
      {children && <div className="mt-4 flex flex-col">{children}</div>}
      {more}
    </section>
  )
}
