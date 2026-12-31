import { Dumbbell, MapPin, Play } from 'lucide-react'
import { useState } from 'react'
import { equipmentAt, gymById } from '../../data/gyms.ts'
import { buildWorkout, estimateMinutes, FOCUS_INFO, FOCUSES, type Focus } from '../../data/plan.ts'
import { clock, duration, relativeDay, weekOf } from '../../lib/dates.ts'
import { volume } from '../../lib/progression.ts'
import type { Session } from '../../lib/schema.ts'
import { setState, useStore } from '../../lib/store.ts'
import { makeEntry, musclesOf, nextVariant, planFor } from '../../lib/training.ts'
import { exerciseById } from '../../data/exercises.ts'
import { BodyMap } from '../../ui/BodyMap.tsx'
import { go, useToday } from '../../ui/hooks.ts'
import { Button, Empty, List, Page, Row, Section } from '../../ui/kit.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { begin } from './actions.ts'
import { ExerciseSheet } from './ExerciseSheet.tsx'
import { loadText, setsText } from './format.ts'
import { GymSheet } from './GymSheet.tsx'

export function GymPage() {
  const day = useToday()
  const state = useStore((s) => s)
  const plan = planFor(day, state)
  const [picked, setPicked] = useState<Focus | null>(null)
  const [gyms, setGyms] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [past, setPast] = useState<Session | null>(null)

  const gym = gymById(state.gym)
  const focus = picked ?? plan.focus ?? plan.suggested
  const variant = nextVariant(state.sessions, focus)
  const workout = buildWorkout(focus, variant, equipmentAt(gym.id, state.checks)).map((p) =>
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
        : 'Rest day. This is what you did longest ago.'

  return (
    <Page title="Gym">
      <button
        type="button"
        onClick={() => setGyms(true)}
        className="tap mb-3 flex min-h-13 w-full items-center gap-2.5 rounded-card bg-surface px-4 text-left"
      >
        <MapPin size={19} className="shrink-0 text-rope-ink" aria-hidden />
        <span className="min-w-0 flex-1 truncate font-semibold">{gym.short}</span>
        <span className="text-sub font-semibold text-rope-ink">Switch</span>
      </button>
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
                <p className="mt-1 text-sub text-ink-2">{line}</p>
                <p className="mt-auto pt-4 text-sub text-ink-2">{FOCUS_INFO[focus].muscles}</p>
                <p className="text-sub text-ink-2">About {estimateMinutes(workout)} min</p>
              </div>
              <BodyMap {...muscles} side="front" className="h-44 shrink-0" />
              <BodyMap {...muscles} side="back" className="h-44 shrink-0" />
            </div>
            <div className="px-4 pb-4">
              <Button className="w-full" onClick={() => begin(focus, gym.id)}>
                <Play size={19} fill="currentColor" aria-hidden />
                Start {FOCUS_INFO[focus].name.toLowerCase()}
              </Button>
            </div>
            <ul className="divide-y divide-line border-t border-line">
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

function PastSheet({ session, onClose }: { session: Session; onClose: () => void }) {
  const [sure, setSure] = useState(false)
  const minutes = ((session.endedAt ?? session.startedAt) - session.startedAt) / 60_000
  return (
    <Sheet
      open
      onClose={onClose}
      title={`${FOCUS_INFO[session.focus].name}, ${relativeDay(session.date).toLowerCase()}`}
      hint={`${duration(minutes)} at ${gymById(session.gym).short}. ${Math.round(volume(session)).toLocaleString('en-US')} lb moved.`}
    >
      <List>
        {session.entries.map((e, i) => {
          const ex = exerciseById(e.exercise)
          return (
            <Row
              key={i}
              title={ex.name}
              detail={`${setsText(e.done)} reps`}
              trail={loadText(ex, Math.max(...e.done.map((d) => d.weight)))}
            />
          )
        })}
      </List>
      <Button
        look="danger"
        className="mt-3 w-full"
        onClick={() => {
          if (!sure) return setSure(true)
          setState((s) => ({ sessions: s.sessions.filter((x) => x.id !== session.id) }))
          onClose()
        }}
      >
        {sure ? 'Tap again to delete for good' : 'Delete workout'}
      </Button>
    </Sheet>
  )
}
