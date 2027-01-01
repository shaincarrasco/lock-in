import { ChevronDown, Dumbbell, Lock, MapPin, Play, Video } from 'lucide-react'
import { useState } from 'react'
import { equipmentAt, gymById } from '../../data/gyms.ts'
import { buildWorkout, shape, estimateMinutes, FOCUS_INFO, FOCUSES, type Focus } from '../../data/plan.ts'
import { clock, relativeDay, weekOf } from '../../lib/dates.ts'
import { inApp, THEM, useBlocking } from '../../lib/native.ts'
import type { Session } from '../../lib/schema.ts'
import { setState, useStore } from '../../lib/store.ts'
import { makeEntry, musclesOf, nextVariant, planFor } from '../../lib/training.ts'
import { exerciseById } from '../../data/exercises.ts'
import { BodyMap } from '../../ui/BodyMap.tsx'
import { go, useToday } from '../../ui/hooks.ts'
import { Button, Empty, List, Page, Row, Section, TextButton } from '../../ui/kit.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { cn } from '../../ui/cn.ts'
import { AtHome } from '../today/workout.tsx'
import { begin, restFor } from './actions.ts'
import { ExerciseSheet } from './ExerciseSheet.tsx'
import { loadText } from './format.ts'
import { GymSheet } from './GymSheet.tsx'
import { PastSheet } from './PastSheet.tsx'

export function GymPage() {
  const day = useToday()
  const state = useStore((s) => s)
  const blocking = useBlocking()
  const plan = planFor(day, state)
  const [picked, setPicked] = useState<Focus | null>(null)
  const [gyms, setGyms] = useState(false)
  const [list, setList] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [past, setPast] = useState<Session | null>(null)

  const gym = gymById(state.gym)
  const focus = picked ?? plan.focus ?? plan.suggested
  const variant = nextVariant(state.sessions, focus)
  const workout = shape(buildWorkout(focus, variant, equipmentAt(gym.id, state.checks)), state.train.length).map((p) =>
    makeEntry(p.exercise.id, p, state.sessions, gym.id, day),
  )
  const muscles = musclesOf(workout.map((e) => e.exercise))
  const week = weekOf(day)
  const count = state.sessions.filter((s) => week.includes(s.date)).length
  const recent = [...state.sessions].sort((a, b) => b.startedAt - a.startedAt)
  const elsewhere = plan.event && plan.gym !== gym.id && !plan.done ? plan : null

  const line = plan.done
    ? 'Done for today. This is what comes next.'
    : plan.focus === focus
      ? plan.event?.start
        ? `Today at ${clock(plan.event.start)}`
        : 'Today'
      : plan.focus
        ? `Today is ${FOCUS_INFO[plan.focus].name.toLowerCase()} day`
        : recent.length
          ? 'Rest day. This is what you did longest ago.'
          : 'Rest day, but it is ready if you are.'

  return (
    <Page
      title="Gym"
      action={
        <TextButton onClick={() => setGyms(true)} aria-label={`${gym.short}. Switch gym`}>
          <MapPin size={17} aria-hidden />
          {gym.short}
        </TextButton>
      }
    >
      {elsewhere && (
        <button
          type="button"
          onClick={() => setState(() => ({ gym: elsewhere.gym }))}
          className="tap mb-3 flex min-h-11 w-full items-center justify-between gap-2 rounded-control bg-sunken px-4 text-left text-sub"
        >
          <span>Your calendar says {gymById(elsewhere.gym).short} today</span>
          <span className="shrink-0 font-semibold text-rope-ink">Use it</span>
        </button>
      )}

      {state.active ? (
        <section className="rounded-card bg-surface p-5">
          <h2 className="wide text-large font-extrabold">{FOCUS_INFO[state.active.focus].name}</h2>
          <p className="mt-1 text-ink-2">
            In progress, {state.active.entries.reduce((t, e) => t + e.done.length, 0)} of{' '}
            {state.active.entries.reduce((t, e) => t + e.sets, 0)} sets logged.
          </p>
          <Button className="mt-4 w-full" onClick={() => go('workout')}>
            <Play size={19} fill="currentColor" aria-hidden />
            Back to workout
          </Button>
        </section>
      ) : (
        <>
          <Segmented
            label="Workout"
            value={focus}
            onChange={setPicked}
            options={FOCUSES.map((f) => ({ value: f, label: FOCUS_INFO[f].name }))}
          />
          <section className="mt-3 overflow-hidden rounded-card bg-surface">
            <div className="flex items-stretch gap-2 p-4">
              <div className="flex min-w-0 flex-1 flex-col">
                <h2 className="wide text-large font-extrabold">{FOCUS_INFO[focus].name}</h2>
                <p className="mt-1 text-sub">{FOCUS_INFO[focus].muscles}</p>
                <p className="mt-1 text-sub text-ink-2">{line}</p>
              </div>
              <BodyMap {...muscles} side="front" className="h-44 shrink-0" />
              <BodyMap {...muscles} side="back" className="h-44 shrink-0" />
            </div>
            <div className="px-4 pb-4">
              <Button className="w-full" onClick={() => begin(focus, gym.id)}>
                <Play size={19} fill="currentColor" aria-hidden />
                Start {FOCUS_INFO[focus].name.toLowerCase()}
              </Button>
              {!gym.home && <AtHome focus={focus} className="mt-1 -mb-2 w-full" />}
            </div>
            <button
              type="button"
              aria-expanded={list}
              onClick={() => setList(!list)}
              className="flex min-h-14 w-full items-center gap-3 border-t border-line px-4 text-left active:bg-sunken"
            >
              <span className="flex-1 font-semibold">{workout.length} exercises</span>
              <span className="text-sub text-ink-2">
                About {estimateMinutes(workout.map((e) => ({ ...e, rest: restFor(e.rest) || e.rest })))} min
              </span>
              <ChevronDown size={18} aria-hidden className={cn('-mr-1 text-ink-3 transition-transform', list && 'rotate-180')} />
            </button>
            <ul hidden={!list} className="divide-y divide-line border-t border-line">
              {workout.map((e) => {
                const ex = exerciseById(e.exercise)
                return (
                  <Row
                    key={e.exercise}
                    title={ex.name}
                    detail={`${e.sets} sets of ${e.lo} to ${e.hi}`}
                    trail={loadText(ex, e.weight)}
                    chevron
                    onClick={() => setOpen(ex.id)}
                  />
                )
              })}
            </ul>
          </section>
        </>
      )}

      <List className="mt-3">
        <Row
          lead={<Video size={21} aria-hidden className="text-rope-ink" />}
          title="Check my form"
          detail="Film a set and see what to fix"
          chevron
          onClick={() => go('form')}
        />
        <Row
          lead={<Lock size={21} aria-hidden className="text-rope-ink" />}
          title="Workout first"
          detail={
            blocking
              ? `${THEM} wait for it`
              : inApp
                ? 'Lock the apps that eat your day until it is done'
                : 'Make Instagram and TikTok wait for it'
          }
          chevron
          onClick={() => go('block')}
        />
      </List>

      <Section title="Recent" action={<span className="text-sub text-ink-2">{count} this week</span>}>
        {recent.length ? (
          <List>
            {recent.slice(0, 6).map((s) => (
              <Row
                key={s.id}
                title={FOCUS_INFO[s.focus].name}
                detail={`${relativeDay(s.date, day)}, ${gymById(s.gym).short}`}
                trail={`${s.entries.reduce((t, e) => t + e.done.length, 0)} sets`}
                chevron
                onClick={() => setPast(s)}
              />
            ))}
          </List>
        ) : (
          <Empty icon={<Dumbbell size={28} />} text="Finish a workout and it lands here, with every set." />
        )}
      </Section>

      <GymSheet open={gyms} onClose={() => setGyms(false)} />
      <ExerciseSheet id={open} gym={gym.id} onClose={() => setOpen(null)} />
      {past && <PastSheet session={past} onClose={() => setPast(null)} />}
    </Page>
  )
}
