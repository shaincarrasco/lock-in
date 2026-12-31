import { useState } from 'react'
import { lastWeight, ACTIVITY, ageFrom, feet, GOAL, split, thisYear, type Targets } from '../../lib/targets.ts'
import type { Profile, State } from '../../lib/schema.ts'
import { body, fromBody, metric } from '../../lib/units.ts'
import { getState, setState } from '../../lib/store.ts'
import { Dial } from '../../ui/Dial.tsx'
import { Field, Note } from '../../ui/kit.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { Choices, Shell } from './Shell.tsx'

export type Ask = 'name' | 'body' | 'age' | 'height' | 'weight' | 'activity' | 'goal' | 'target' | 'place' | 'days'
export type Draft = Profile & { body: State['body'] | null; weight: number | null }

const BODY = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
] as const
const PLACES = [
  { value: 'full-gym', label: 'A gym', detail: 'Racks, cables, machines' },
  { value: 'dumbbells-only', label: 'With dumbbells', detail: 'At home or in a small gym' },
  { value: 'home-floor', label: 'No equipment', detail: 'Just the floor and a chair' },
] as const
/** Which day trains what, Monday first. */
export const WEEKS = {
  '0': [null, null, null, null, null, null, null],
  '3': ['push', null, 'pull', null, 'legs', null, null],
  '4': ['push', 'pull', null, 'legs', 'push', null, null],
  '5': ['push', 'pull', 'legs', null, 'push', 'pull', null],
  '6': ['push', 'pull', 'legs', 'push', 'pull', 'legs', null],
} as const
const DAYS = [
  { value: '3', label: '3', detail: 'A good place to start' },
  { value: '4', label: '4' },
  { value: '5', label: '5' },
  { value: '6', label: '6' },
  { value: '0', label: 'None for now' },
] as const
const everyFoot = (v: number) => `${v / 12} ft`

type Props = {
  ask: Ask
  d: Draft
  plan: Targets | null
  onAnswer: (change: Partial<Draft> & { kcal?: number; place?: true; days?: true }) => void
  onBack: () => void
}

/** One question on its own screen. Answering goes back to the list. */
export function Question(p: Props) {
  const { ask, d, onAnswer, onBack } = p
  if (ask === 'name') return <Name {...p} />
  if (ask === 'target') return <Target {...p} />
  if (ask === 'body')
    return (
      <Shell title="Which body is yours?" text="It changes how many calories you burn." next={null} onBack={onBack}>
        <Choices label="Body" options={BODY} value={d.body} onPick={(x) => onAnswer({ body: x })} />
      </Shell>
    )
  if (ask === 'activity')
    return (
      <Shell title="How active are you?" next={null} onBack={onBack}>
        <Choices label="How active" options={ACTIVITY} value={d.activity} onPick={(activity) => onAnswer({ activity })} />
      </Shell>
    )
  if (ask === 'goal')
    return (
      <Shell title="What do you want?" next={null} onBack={onBack}>
        <Choices label="Goal" options={GOAL} value={d.goal} onPick={(goal) => onAnswer({ goal })} />
      </Shell>
    )
  if (ask === 'place')
    return (
      <Shell title="Where do you train?" text="Change it any time, or add your own gym later." next={null} onBack={onBack}>
        <Choices
          label="Where you train"
          options={PLACES}
          value={null}
          onPick={(gym) => {
            setState(() => ({ gym }))
            onAnswer({ place: true })
          }}
        />
      </Shell>
    )
  if (ask === 'days')
    return (
      <Shell title="How many workouts a week?" text="Pick what you can keep up, not your best week." next={null} onBack={onBack}>
        <Choices
          label="Workouts a week"
          options={DAYS}
          value={null}
          onPick={(n) => {
            setState(() => ({ week: [...WEEKS[n]] }))
            onAnswer({ days: true })
          }}
        />
      </Shell>
    )
  return <Turn {...p} ask={ask} />
}

function Name({ d, onAnswer, onBack }: Props) {
  const [name, setName] = useState(d.name)
  return (
    <Shell
      title="What should we call you?"
      next="Save"
      ready={!!name.trim()}
      onNext={() => onAnswer({ name: name.trim() })}
      onBack={onBack}
    >
      <Field
        label="First name"
        autoComplete="given-name"
        maxLength={40}
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="h-14 text-title"
      />
    </Shell>
  )
}

const DIALS = {
  age: { title: 'How old are you?', label: 'Age', unit: 'years', min: 13, max: 100, step: 1, major: 5 },
  height: { title: 'How tall are you?', label: 'Height', unit: '', min: 48, max: 90, step: 1, major: 12, say: feet, mark: everyFoot },
  weight: { title: 'What do you weigh?', label: 'Weight', unit: 'lb', min: 70, max: 450, step: 1, major: 5 },
}
const METRIC = {
  age: DIALS.age,
  height: { title: DIALS.height.title, label: 'Height', unit: 'cm', min: 120, max: 230, step: 1, major: 10 },
  weight: { title: DIALS.weight.title, label: 'Weight', unit: 'kg', min: 30, max: 205, step: 0.5, major: 5 },
}
type Measure = keyof typeof DIALS
/** What the dial starts on, in the units on screen. */
function begin(ask: Measure, d: Draft): number {
  if (ask === 'age') return d.born ? ageFrom(d.born) : 20
  if (ask === 'height') return Math.round((d.height ?? 68) * (metric() ? 2.54 : 1))
  return body(d.weight ?? lastWeight(getState().days) ?? 160)
}
function Turn({ ask, d, onAnswer, onBack }: Props & { ask: Measure }) {
  const cm = metric()
  const [n, setN] = useState(() => begin(ask, d))
  const { title, ...dial } = (cm ? METRIC : DIALS)[ask]
  const save = () =>
    onAnswer(ask === 'age' ? { born: thisYear() - n } : ask === 'height' ? { height: cm ? n / 2.54 : n } : { weight: fromBody(n) })
  const units = (to: 'us' | 'metric') => {
    setState((s) => ({ look: { ...s.look, units: to } }))
    setN(begin(ask, d))
  }
  return (
    <Shell title={title} next="Save" onNext={save} onBack={onBack}>
      <Dial key={String(cm)} big {...dial} value={n} start={n} onSet={setN} />
      {ask !== 'age' && (
        <div className="mx-auto mt-6 w-60">
          <Segmented
            label="Units"
            value={cm ? 'metric' : 'us'}
            onChange={units}
            options={[
              { value: 'us', label: ask === 'height' ? 'Feet' : 'Pounds' },
              { value: 'metric', label: ask === 'height' ? 'Centimeters' : 'Kilos' },
            ]}
          />
        </div>
      )}
    </Shell>
  )
}

function Target({ d, plan, onAnswer, onBack }: Props) {
  const [kcal, setKcal] = useState(plan?.kcal ?? 2000)
  if (!plan) return null
  const mine = split(kcal, plan.protein)
  return (
    <Shell
      title={d.name ? `${d.name}, this is your day.` : 'This is your day.'}
      text="An estimate to start from. Slide it if you know better."
      next="Save"
      onNext={() => onAnswer({ kcal })}
      onBack={onBack}
    >
      <Dial
        big
        label="Calories a day"
        unit="calories"
        min={1000}
        max={6000}
        step={50}
        major={500}
        value={kcal}
        start={kcal}
        onSet={setKcal}
      />
      <dl className="mt-7 grid grid-cols-3 text-center">
        {(['protein', 'carbs', 'fat'] as const).map((m) => (
          <div key={m} className="flex flex-col-reverse">
            <dt className="text-sub text-ink-2">{m[0]!.toUpperCase() + m.slice(1)}</dt>
            <dd className="text-head font-bold">{mine[m]} g</dd>
          </div>
        ))}
      </dl>
      {plan.note && (
        <div className="mt-5">
          <Note>{plan.note}</Note>
        </div>
      )}
    </Shell>
  )
}
