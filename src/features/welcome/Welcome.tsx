import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { hasAccount } from '../../lib/account.ts'
import { today } from '../../lib/dates.ts'
import { getState, setState, updateDay, useStore } from '../../lib/store.ts'
import { split, targets, whole } from '../../lib/targets.ts'
import { Cover } from './Cover.tsx'
import { Hub } from './Hub.tsx'
import { LogIn, RecoveryCode, SignUp } from './account.tsx'
import { Question, type Ask, type Draft } from './Question.tsx'

type Step = 'cover' | 'account' | 'login' | 'code' | 'hub' | Ask

/** Cover, account, then one list of questions. Each answer is optional, in any order, and saved as it is given. */
export function Welcome() {
  // Signed up, then closed the app halfway: carry on from the questions.
  const [step, setStep] = useState<Step>(() => (hasAccount() ? 'hub' : 'cover'))
  const [way, setWay] = useState(1)
  const [code, setCode] = useState('')
  /** Came back with a recovery code, so there is nothing left to ask. */
  const [returning, setReturning] = useState(false)
  const [typed, setTyped] = useState('')
  const [body, setBody] = useState<Draft['body']>(null)
  const [weight, setWeight] = useState(() => getState().days[today()]?.weight ?? null)
  const [set, setSet] = useState({ place: false, days: false })
  const [kcal, setKcal] = useState<number | null>(null)
  const saved = useStore((s) => s.profile)
  const d: Draft = { name: '', born: null, height: null, activity: null, goal: null, ...saved, body, weight }

  const to = (next: Step, dir = 1) => {
    setWay(dir)
    setStep(next)
    window.scrollTo(0, 0)
  }
  const full = whole(d)
  const plan = full && body && weight ? targets(full, body, weight) : null
  const mine = plan && kcal !== null ? { ...plan, ...split(kcal, plan.protein) } : plan

  const answer = (change: Partial<Draft> & { kcal?: number; place?: true; days?: true }) => {
    const { body: b, weight: w, kcal: k, place, days, ...rest } = change
    if (place || days) {
      setSet((x) => ({ place: x.place || !!place, days: x.days || !!days }))
      return to('hub', -1)
    }
    setKcal(k ?? null)
    if (b) {
      setBody(b)
      setState(() => ({ body: b }))
    }
    if (w) {
      setWeight(w)
      updateDay(today(), (x) => ({ ...x, weight: w }))
    }
    if (Object.keys(rest).length) {
      const { body: _b, weight: _w, ...now } = d
      setState(() => ({ profile: { ...now, ...rest } }))
    }
    to('hub', -1)
  }
  const finish = () => {
    if (mine) {
      const { protein, carbs, fat } = mine
      setState((s) => ({ goals: { ...s.goals, kcal: mine.kcal, protein, carbs, fat } }))
    }
    setState(() => ({ welcomed: true }))
  }
  const showCode = (c: string, back: boolean) => {
    setReturning(back)
    setCode(c)
    to('code')
  }

  const screen = () => {
    switch (step) {
      case 'cover':
        return <Cover onJoin={() => to('account')} onLogin={() => to('login')} onSkip={() => to('hub')} />
      case 'account':
        return (
          <SignUp
            onBack={() => to('cover', -1)}
            onSkip={() => to('hub')}
            onDone={(c) => showCode(c, false)}
            onLogin={(phone) => {
              setTyped(phone)
              to('login')
            }}
          />
        )
      case 'login':
        return <LogIn start={typed} onBack={() => to('cover', -1)} onDone={finish} onCode={(c) => showCode(c, true)} />
      case 'code':
        return <RecoveryCode code={code} onDone={returning ? finish : () => to('hub')} />
      case 'hub':
        return (
          <Hub
            d={d}
            plan={mine}
            set={set}
            onPick={(q) => to(q)}
            onDone={finish}
            {...(!hasAccount() && { onBack: () => to('cover', -1) })}
          />
        )
      default:
        return <Question ask={step} d={d} plan={mine} onAnswer={answer} onBack={() => to('hub', -1)} />
    }
  }

  return (
    <main className="overflow-x-clip">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={{ opacity: 0, x: way * 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {screen()}
        </motion.div>
      </AnimatePresence>
    </main>
  )
}
