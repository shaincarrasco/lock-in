import { ChevronDown, MapPin } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { exerciseById } from '../../data/exercises.ts'
import { gymById } from '../../data/gyms.ts'
import { stopwatch } from '../../lib/dates.ts'
import type { Session } from '../../lib/schema.ts'
import { useStore } from '../../lib/store.ts'
import { entryDone } from '../../lib/training.ts'
import { cn } from '../../ui/cn.ts'
import { go, useNow } from '../../ui/hooks.ts'
import { Button, IconButton } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { discard, finish, undoSet } from './actions.ts'
import { AddSheet } from './AddSheet.tsx'
import { GymSheet } from './GymSheet.tsx'
import { Checklist } from './live/Checklist.tsx'
import { One } from './live/One.tsx'
import { Summary } from './live/Summary.tsx'
import { SwapSheet } from './SwapSheet.tsx'

export function Workout() {
  const session = useStore((s) => s.active)
  if (!session) return <NoWorkout />
  return <Live session={session} />
}
function NoWorkout() {
  useEffect(() => {
    // Finishing already chose where to go. This is for opening the address with nothing running.
    if (location.hash.startsWith('#/workout')) go('today')
  }, [])
  return null
}

function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    const get = () => {
      if (document.visibilityState === 'visible')
        navigator.wakeLock?.request('screen').then(
          (l) => (lock = l),
          () => {},
        )
    }
    get()
    document.addEventListener('visibilitychange', get)
    return () => {
      document.removeEventListener('visibilitychange', get)
      void lock?.release()
    }
  }, [])
}

function Live({ session }: { session: Session }) {
  useWakeLock()
  const { entries } = session
  const list = useStore((s) => s.train.how === 'list')
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      entries.findIndex((e) => !entryDone(e)),
    ),
  )
  const [sheet, setSheet] = useState<'swap' | 'add' | 'gym' | 'finish' | null>(null)
  const pick = useCallback((k: number) => setIndex(k), [])
  const i = Math.max(0, Math.min(index, entries.length - 1))
  const allDone = entries.length > 0 && entries.every(entryDone)
  const close = () => setSheet(null)
  const undo = () => {
    const at = (k: number) => entries[k]?.done.at(-1)?.at ?? 0
    const last = entries.reduce((best, _, k) => (at(k) > at(best) ? k : best), 0)
    undoSet(last)
    setIndex(last)
  }

  return (
    <main className="mx-auto flex h-dvh max-w-xl flex-col overflow-hidden pt-[env(safe-area-inset-top)] pb-[max(12px,env(safe-area-inset-bottom))]">
      <div className="flex shrink-0 items-center gap-2 px-4 pt-2">
        <IconButton label="Back to the app, workout keeps running" onClick={() => go('gym')}>
          <ChevronDown size={22} />
        </IconButton>
        <button
          type="button"
          onClick={() => setSheet('gym')}
          className="tap flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center rounded-control"
        >
          <span className="flex max-w-full items-center gap-1 text-sub font-semibold">
            <MapPin size={14} aria-hidden />
            <span className="truncate">{gymById(session.gym).short}</span>
          </span>
          <Elapsed since={session.startedAt} />
        </button>
        <Button
          look={allDone ? 'main' : 'soft'}
          className="min-h-11 px-4 text-sub"
          onClick={() => (allDone ? finishAndGo() : setSheet('finish'))}
        >
          Finish
        </Button>
      </div>

      <div className={cn('flex shrink-0 gap-1.5 px-4 pt-2', list && 'hidden')}>
        {entries.map((e, k) => (
          <button
            key={k}
            type="button"
            aria-label={`${exerciseById(e.exercise).name}, ${e.done.length} of ${e.sets} sets`}
            aria-current={k === i ? 'step' : undefined}
            onClick={() => setIndex(k)}
            className="flex h-9 flex-1 items-center"
          >
            <span className={cn('relative h-1.5 w-full overflow-hidden rounded-full bg-sunken', k === i && 'h-2.5')}>
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-rope transition-[width] duration-300"
                style={{ width: `${Math.min(1, e.done.length / e.sets) * 100}%` }}
              />
            </span>
          </button>
        ))}
      </div>

      {allDone ? (
        <Summary session={session} onUndo={undo} onSave={finishAndGo} onAdd={() => setSheet('add')} />
      ) : list ? (
        <Checklist
          session={session}
          onAdd={() => setSheet('add')}
          onChange={(k) => {
            setIndex(k)
            setSheet('swap')
          }}
        />
      ) : entries[i] ? (
        <One session={session} i={i} onIndex={pick} onChange={() => setSheet('swap')} paused={sheet !== null} />
      ) : (
        <div className="flex flex-1 flex-col justify-center gap-3 px-5">
          <p className="text-center text-ink-2">Nothing in this workout yet.</p>
          <Button onClick={() => setSheet('add')}>Add an exercise</Button>
        </div>
      )}

      <SwapSheet open={sheet === 'swap'} onClose={close} index={i} onIndex={setIndex} onAdd={() => setSheet('add')} />
      <AddSheet
        open={sheet === 'add'}
        onClose={close}
        onAdded={() => {
          setIndex(entries.length)
          close()
        }}
      />
      <GymSheet open={sheet === 'gym'} onClose={close} />
      <Sheet open={sheet === 'finish'} onClose={close} title="Finish early?" hint="Every set you logged is kept. The rest is skipped.">
        <div className="flex flex-col gap-2">
          <Button onClick={finishAndGo} disabled={!entries.some((e) => e.done.length)}>
            Finish and save
          </Button>
          <Button look="danger" onClick={discard}>
            Delete this workout
          </Button>
        </div>
      </Sheet>
    </main>
  )
}
const finishAndGo = () => {
  finish()
  go('today')
}

function Elapsed({ since }: { since: number }) {
  const now = useNow(1000)
  return <span className="text-foot text-ink-2">{stopwatch(now - since)}</span>
}
