import { Camera, ChevronLeft, Hand } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { gateKnows, syncNow } from '../../lib/account.ts'
import { clock, timeOf, today } from '../../lib/dates.ts'
import { DOWNLOAD } from '../../lib/form/pose.ts'
import { earn, openUntil } from '../../lib/gate.ts'
import { inApp, tellWaits, THEM, useBlocking } from '../../lib/native.ts'
import { updateDay, useStore } from '../../lib/store.ts'
import { useNow } from '../../ui/hooks.ts'
import { Button, IconButton, Note } from '../../ui/kit.tsx'
import { armBeep, beep } from '../gym/beep.ts'
import { CameraCount } from './CameraCount.tsx'
import { TouchCount } from './TouchCount.tsx'

const leave = () => (history.length > 1 ? history.back() : (location.hash = '/today'))
type Step = 'pick' | 'camera' | 'touch' | 'done'

/** One push-up opens the apps that wait for one minute, for a day when that is all someone will do. */
export function PushupPage() {
  const [step, setStep] = useState<Step>('pick')
  const [reps, setReps] = useState(0)
  const fresh = useRef(0)

  /** Saves what was counted. Also runs when someone leaves without tapping Done, so no push-up is lost. */
  const save = useCallback(() => {
    const n = fresh.current
    if (!n) return
    fresh.current = 0
    updateDay(today(), (d) => earn(d, n, Date.now()))
  }, [])
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState !== 'hidden' || !fresh.current) return
      save()
      setStep('done')
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      save()
    }
  }, [save])

  const start = (how: 'camera' | 'touch') => {
    armBeep()
    setReps(0)
    setStep(how)
  }
  const onRep = useCallback(() => {
    fresh.current++
    setReps(fresh.current)
    beep()
  }, [])
  const finish = () => {
    save()
    setStep(reps ? 'done' : 'pick')
  }
  return (
    <main
      // Keeps an update from restarting the app in the middle of a set.
      data-hold
      className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+20px)]"
    >
      <header className="flex min-h-11 items-center gap-3">
        <IconButton label="Back" onClick={step === 'camera' || step === 'touch' ? finish : leave}>
          <ChevronLeft size={23} />
        </IconButton>
        <h1 className="text-title font-bold">Push-ups</h1>
      </header>
      {step === 'pick' && <Pick onPick={start} />}
      {step === 'camera' && <CameraCount reps={reps} onRep={onRep} onDone={finish} onTouch={() => start('touch')} />}
      {step === 'touch' && <TouchCount reps={reps} onRep={onRep} onDone={finish} />}
      {step === 'done' && <Done reps={reps} onMore={() => setStep('pick')} />}
    </main>
  )
}

function Pick({ onPick }: { onPick: (how: 'camera' | 'touch') => void }) {
  const until = useStore((s) => openUntil(s, Date.now()))
  return (
    <>
      <div className="flex flex-1 flex-col justify-center py-8">
        <p className="wide text-[2.75rem] leading-[1.05] font-extrabold text-balance">1 push-up, 1 minute.</p>
        <p className="mt-4 max-w-[34ch] text-ink-2 text-pretty">
          Do one for every minute you want. {THEM} open right after, then wait again.
        </p>
        {until && <p className="mt-4 font-semibold">Open until {clock(timeOf(until))}. New ones are added.</p>}
      </div>
      <Button className="min-h-15 w-full text-title" onClick={() => onPick('camera')}>
        <Camera size={20} aria-hidden />
        Count with the camera
      </Button>
      <Button look="soft" className="mt-2 min-h-13 w-full" onClick={() => onPick('touch')}>
        <Hand size={18} aria-hidden />
        Count by touch
      </Button>
      <p className="mt-3 text-center text-sub text-ink-2 text-pretty">
        The camera picture stays on this phone and is never saved. The first time downloads about {DOWNLOAD} MB.
      </p>
    </>
  )
}

/** Says it is open only once the server knows, because that is what the iPhone asks. */
function Done({ reps, onMore }: { reps: number; onMore: () => void }) {
  const now = useNow(1000)
  const gate = useBlocking()
  const until = useStore((s) => openUntil(s, now))
  const [sent, setSent] = useState<'sending' | 'yes' | 'no'>('sending')
  // The iPhone app opens them by itself. The website has to tell the server.
  const send = useCallback(
    () => (inApp ? tellWaits().then(() => setSent('yes')) : syncNow().then(() => setSent(gateKnows() ? 'yes' : 'no'))),
    [],
  )
  useEffect(() => {
    if (!gate) return
    void send()
    // The phone may have been put away before the first try got through.
    const again = () => void (document.visibilityState === 'visible' && send())
    document.addEventListener('visibilitychange', again)
    return () => document.removeEventListener('visibilitychange', again)
  }, [gate, send])
  const left = until ? Math.ceil((until - now) / 1000) : 0
  return (
    <>
      <div role="status" className="flex flex-1 flex-col justify-center py-8">
        <p className="wide text-[2.75rem] leading-[1.05] font-extrabold text-balance">
          {until ? `Open until ${clock(timeOf(until))}.` : 'Time is up.'}
        </p>
        <p className="mt-4 text-ink-2">
          {reps === 1 ? '1 push-up, 1 minute.' : `${reps} push-ups, ${reps} minutes.`}
          {until && !gate ? ' Nothing is locked right now, so this only counts.' : ''}
        </p>
        {until && (
          <p aria-hidden className="wide mt-8 text-[5rem] leading-none font-extrabold tabular-nums">
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
          </p>
        )}
      </div>
      {until && gate && sent === 'no' && (
        <div className="mb-3">
          <Note tone="bad">This did not reach the server, so the apps may still wait. Check your signal.</Note>
          <Button
            className="mt-3 w-full"
            onClick={() => {
              setSent('sending')
              void send()
            }}
          >
            Try again
          </Button>
        </div>
      )}
      {until && gate && sent !== 'no' && (
        <p className="mb-4 text-center font-semibold">{sent === 'yes' ? 'Go open the app.' : 'Opening the apps'}</p>
      )}
      <Button look="soft" className="min-h-13 w-full" onClick={onMore}>
        Do more
      </Button>
    </>
  )
}
