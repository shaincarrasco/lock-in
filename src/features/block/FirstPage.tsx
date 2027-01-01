import { Play } from 'lucide-react'
import { useEffect } from 'react'
import { FOCUS_INFO } from '../../data/plan.ts'
import { syncNow } from '../../lib/account.ts'
import { clock, timeOf } from '../../lib/dates.ts'
import { openUntil } from '../../lib/gate.ts'
import { inApp, THEM, useBlocking } from '../../lib/native.ts'
import { push } from '../../lib/push.ts'
import { useStore } from '../../lib/store.ts'
import { planFor } from '../../lib/training.ts'
import { go, useNow, useToday } from '../../ui/hooks.ts'
import { Button } from '../../ui/kit.tsx'
import { LockMark } from '../../ui/LockMark.tsx'
import { begin } from '../gym/actions.ts'
import { AtHome } from '../today/workout.tsx'

/**
 * Where someone lands when Instagram or TikTok is still waiting. The iPhone opens it in Safari, which may never have
 * seen their log, so it also has to make sense with nothing saved.
 */
export function FirstPage() {
  const day = useToday()
  const s = useStore((x) => x)
  const blocking = useBlocking()
  const known = s.welcomed || inApp
  const plan = planFor(day, s)
  const free = known && !s.active && (!plan.focus || !!plan.done || !!s.days[day]?.off || !!plan.event?.optional)
  const now = useNow(5000)
  const until = free ? null : openUntil(s, now)
  const open = free || !!until
  // It may only be locked because this phone had no signal when the workout was saved.
  useEffect(() => void (known && syncNow()), [known])
  const focus = s.active?.focus ?? plan.focus
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+20px)] text-center">
      <div className="flex flex-1 flex-col items-center justify-center">
        <LockMark closed={!open} className="h-36 short:h-24" />
        <h1 className="wide mt-8 text-[2.75rem] leading-[1.05] font-extrabold text-balance">
          {free ? 'You are free.' : until ? `Open until ${clock(timeOf(until))}.` : 'Workout first.'}
        </h1>
        <p className="mt-3 max-w-[30ch] text-ink-2 text-pretty">
          {open
            ? 'Go back and open the app again. It can take a few seconds.'
            : known
              ? `${THEM} open again when it is saved.`
              : 'Instagram and TikTok open again when your workout is saved. Open Lock from your Home Screen, or log in here to do it on this page.'}
        </p>
        {!open && <p className="mt-6 max-w-[30ch] text-title font-semibold text-pretty">{push(s, day, 'workout')}</p>}
      </div>
      {known && !free && focus && (
        <div className="w-full">
          <Button className="min-h-15 w-full text-title" onClick={() => (s.active ? go('workout') : begin(focus, plan.gym))}>
            <Play size={20} fill="currentColor" aria-hidden />
            {s.active ? 'Resume' : `Start ${FOCUS_INFO[focus].name.toLowerCase()}`}
          </Button>
          {blocking && (
            <Button look="soft" className="mt-2 w-full" onClick={() => go('pushups')}>
              {until ? 'Do more push-ups' : 'Do push-ups instead'}
            </Button>
          )}
          {!s.active && <AtHome focus={focus} className="mt-1 w-full" />}
        </div>
      )}
      {!known && (
        <Button look="soft" className="w-full" onClick={() => go('today')}>
          Log in here
        </Button>
      )}
      {free && (
        <Button look="soft" className="w-full" onClick={() => go('today')}>
          Open Lock
        </Button>
      )}
    </main>
  )
}
