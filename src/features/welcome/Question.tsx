import { useState } from 'react'
import { lastWeight, ACTIVITY, ageFrom, feet, GOAL, split, thisYear, type Targets } from '../../lib/targets.ts'
import type { Profile, State } from '../../lib/schema.ts'
import { getState } from '../../lib/store.ts'
import { Dial } from '../../ui/Dial.tsx'
import { Field, Note } from '../../ui/kit.tsx'
import { Choices, Shell } from './Shell.tsx'

export type Ask = 'name' | 'body' | 'age' | 'height' | 'weight' | 'activity' | 'goal' | 'target'
export type Draft = Profile & { body: State['body'] | null; weight: number | null }

const BODY = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
] as const
const everyFoot = (v: number) => `${v / 12} ft`

type Props = {
  ask: Ask
  d: Draft
  plan: Targets | null
  onAnswer: (change: Partial<Draft> & { kcal?: number }) => void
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
        <Choices label="Body" options={BODY} value={d.body} onPick={(body) => onAnswer({ body })} />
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
function Turn({ ask, d, onAnswer, onBack }: Props & { ask: keyof typeof DIALS }) {
  const { title, ...dial } = DIALS[ask]
  const [n, setN] = useState(() =>
    ask === 'age'
      ? d.born
        ? ageFrom(d.born)
        : 20
      : ask === 'height'
        ? (d.height ?? 68)
        : (d.weight ?? lastWeight(getState().days) ?? 160),
  )
  const save = () => onAnswer(ask === 'age' ? { born: thisYear() - n } : { [ask]: n })
  return (
    <Shell title={title} next="Save" onNext={save} onBack={onBack}>
      <Dial big {...dial} value={n} start={n} onSet={setN} />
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
