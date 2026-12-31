import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { today } from '../../lib/dates.ts'
import type { Profile, State } from '../../lib/schema.ts'
import { getState, setState, updateDay } from '../../lib/store.ts'
import { ACTIVITY, feet, GOAL, lastWeight, split, targets } from '../../lib/targets.ts'
import { Dial } from '../../ui/Dial.tsx'
import { Button, Field, Note } from '../../ui/kit.tsx'
import { LogIn, RecoveryCode, SignUp } from './account.tsx'
import { Choices, Shell } from './Shell.tsx'

const ORDER = ['name', 'body', 'age', 'height', 'weight', 'activity', 'goal', 'target', 'account'] as const
type Step = (typeof ORDER)[number] | 'login' | 'code'

const BODY = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
] as const
const year = () => Number(today().slice(0, 4))
const everyFoot = (v: number) => `${v / 12} ft`

type Draft = Omit<Profile, 'activity' | 'goal'> & {
  body: State['body'] | null
  weight: number
  activity: Profile['activity'] | null
  goal: Profile['goal'] | null
}
function firstDraft(): Draft {
  const s = getState()
  const p = s.profile
  return {
    name: p?.name ?? '',
    born: p?.born ?? year() - 20,
    height: p?.height ?? 68,
    activity: p?.activity ?? null,
    goal: p?.goal ?? null,
    body: p ? s.body : null,
    weight: lastWeight(s.days) ?? 160,
  }
}

/** Everything the app needs to know, one question at a time. Skipping leaves the defaults. */
export function Welcome() {
  const [step, setStep] = useState<Step>('name')
  const [way, setWay] = useState(1)
  const [d, setD] = useState(firstDraft)
  const [code, setCode] = useState('')
  const [typed, setTyped] = useState('')
  const [kcal, setKcal] = useState<number | null>(null)

  const to = (next: Step, dir = 1) => {
    setWay(dir)
    setStep(next)
    window.scrollTo(0, 0)
  }
  const at = ORDER.indexOf(step as (typeof ORDER)[number])
  const next = () => to(ORDER[at + 1]!)
  const back = () => to(ORDER[at - 1]!, -1)
  const set = (change: Partial<Draft>) => {
    setD((x) => ({ ...x, ...change }))
    setKcal(null)
  }
  const pick = (change: Partial<Draft>) => {
    set(change)
    next()
  }
  const finish = () => setState(() => ({ welcomed: true }))

  const profile: Profile = {
    name: d.name.trim(),
    born: d.born,
    height: d.height,
    activity: d.activity ?? 'active',
    goal: d.goal ?? 'keep',
  }
  const plan = targets(profile, d.body ?? 'male', d.weight)
  const mine = kcal === null ? plan : { ...plan, ...split(kcal, plan.protein) }
  const keep = () => {
    const { protein, carbs, fat } = mine
    setState((s) => ({ profile, body: d.body ?? s.body, goals: { ...s.goals, kcal: mine.kcal, protein, carbs, fat } }))
    updateDay(today(), (x) => ({ ...x, weight: d.weight }))
    next()
  }

  const screen = () => {
    switch (step) {
      case 'name':
        return (
          <Shell title="What should we call you?" ready={!!d.name.trim()} onNext={next} onSkip={finish}>
            <Field
              label="First name"
              autoComplete="given-name"
              maxLength={40}
              value={d.name}
              onChange={(e) => set({ name: e.target.value })}
              className="h-14 text-title"
            />
            <Button look="plain" className="mt-3 px-0" onClick={() => to('login')}>
              I have an account
            </Button>
          </Shell>
        )
      case 'body':
        return (
          <Shell title="Which body is yours?" text="It changes how many calories you burn." next={null} onBack={back} onSkip={finish}>
            <Choices label="Body" options={BODY} value={d.body} onPick={(body) => pick({ body })} />
          </Shell>
        )
      case 'age':
        return (
          <Shell title="How old are you?" onNext={next} onBack={back} onSkip={finish}>
            <Dial
              big
              label="Age"
              unit="years"
              min={13}
              max={100}
              step={1}
              major={5}
              value={year() - d.born}
              start={20}
              onSet={(n) => set({ born: year() - n })}
            />
          </Shell>
        )
      case 'height':
        return (
          <Shell title="How tall are you?" onNext={next} onBack={back} onSkip={finish}>
            <Dial
              big
              label="Height"
              unit=""
              min={48}
              max={90}
              step={1}
              major={12}
              say={feet}
              mark={everyFoot}
              value={d.height}
              start={68}
              onSet={(height) => set({ height })}
            />
          </Shell>
        )
      case 'weight':
        return (
          <Shell title="What do you weigh?" onNext={next} onBack={back} onSkip={finish}>
            <Dial
              big
              label="Weight"
              unit="lb"
              min={70}
              max={450}
              step={1}
              major={5}
              value={d.weight}
              start={160}
              onSet={(weight) => set({ weight })}
            />
          </Shell>
        )
      case 'activity':
        return (
          <Shell title="How active are you?" next={null} onBack={back} onSkip={finish}>
            <Choices label="How active" options={ACTIVITY} value={d.activity} onPick={(activity) => pick({ activity })} />
          </Shell>
        )
      case 'goal':
        return (
          <Shell title="What do you want?" next={null} onBack={back} onSkip={finish}>
            <Choices label="Goal" options={GOAL} value={d.goal} onPick={(goal) => pick({ goal })} />
          </Shell>
        )
      case 'target':
        return (
          <Shell
            title={`${profile.name || 'Here'}, this is your day.`}
            text="An estimate to start from. Slide it if you know better."
            next="Looks good"
            onNext={keep}
            onBack={back}
          >
            <Dial
              big
              label="Calories a day"
              unit="calories"
              min={1000}
              max={6000}
              step={50}
              major={500}
              value={mine.kcal}
              start={plan.kcal}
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
      case 'account':
        return (
          <SignUp
            onBack={back}
            onSkip={finish}
            onDone={(c) => {
              setCode(c)
              to('code')
            }}
            onLogin={(phone) => {
              setTyped(phone)
              to('login')
            }}
          />
        )
      case 'login':
        return (
          <LogIn
            start={typed}
            onBack={() => to('name', -1)}
            onDone={finish}
            onCode={(c) => {
              setCode(c)
              to('code')
            }}
          />
        )
      case 'code':
        return <RecoveryCode code={code} onDone={finish} />
    }
  }

  return (
    <main className="overflow-x-clip">
      <AnimatePresence mode="wait" initial={false} custom={way}>
        <motion.div
          key={step}
          initial={{ opacity: 0, x: way * 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {screen()}
        </motion.div>
      </AnimatePresence>
    </main>
  )
}
