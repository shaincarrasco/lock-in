import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowLeftRight, ChevronDown, Delete, MapPin, Minus, Plus, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { exerciseById } from '../../data/exercises.ts'
import { gymById } from '../../data/gyms.ts'
import { FOCUS_INFO } from '../../data/plan.ts'
import { countdown, duration, stopwatch } from '../../lib/dates.ts'
import { historyFor, isRecord, sameRange, volume } from '../../lib/progression.ts'
import { typeDigit, WAIT_MS } from '../../lib/reps.ts'
import type { Entry, Session } from '../../lib/schema.ts'
import { getState, setState, useStore } from '../../lib/store.ts'
import { entryDone, musclesOf, nextOpen } from '../../lib/training.ts'
import { bestSide, BodyMap, type Side } from '../../ui/BodyMap.tsx'
import { cn } from '../../ui/cn.ts'
import { go, useNow } from '../../ui/hooks.ts'
import { Dial } from '../../ui/Dial.tsx'
import { Button, Field, IconButton, Num } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { changeEntry, discard, finish, logSet, removeExercise, undoSet } from './actions.ts'
import { armBeep, beep } from './beep.ts'
import { loadText, setsText } from './format.ts'
import { GymSheet } from './GymSheet.tsx'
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

/** The exercise with the most recent set, or -1. */
const lastLogged = (entries: Entry[]): number =>
  entries.reduce((best, e, k) => (e.done.length && (best < 0 || e.done.at(-1)!.at > entries[best]!.done.at(-1)!.at) ? k : best), -1)

function Live({ session }: { session: Session }) {
  useWakeLock()
  const { entries } = session
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      entries.findIndex((e) => !entryDone(e)),
    ),
  )
  const [typed, setTyped] = useState('')
  const [sheet, setSheet] = useState<'swap' | 'gym' | 'finish' | 'weight' | null>(null)
  const [editing, setEditing] = useState<number | null>(null)
  const [flip, setFlip] = useState<{ id: string; side: Side } | null>(null)
  const [record, setRecord] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const still = useReducedMotion()

  const i = Math.min(index, entries.length - 1)
  const entry = entries[i]
  const allDone = entries.length > 0 && entries.every(entryDone)

  // Digits still waiting when you leave are saved, not dropped.
  const waiting = useRef<{ i: number; reps: number } | null>(null)
  const flush = useCallback(() => {
    clearTimeout(timer.current)
    const w = waiting.current
    waiting.current = null
    if (w) logSet(w.i, w.reps)
  }, [])
  useEffect(() => flush, [flush])

  const jump = useCallback(
    (k: number) => {
      flush()
      setTyped('')
      setIndex(k)
    },
    [flush],
  )

  const commit = useCallback(
    (reps: number) => {
      clearTimeout(timer.current)
      waiting.current = null
      const s = getState()
      const e = s.active?.entries[i]
      if (!e || entryDone(e)) return setTyped('')
      armBeep()
      const pr =
        isRecord(historyFor(s.sessions, e.exercise, s.active!.gym), e.weight, reps) &&
        !e.done.some((d) => d.weight * (1 + d.reps / 30) >= e.weight * (1 + reps / 30))
      setRecord(pr ? `${e.exercise}-${e.done.length}` : null)
      logSet(i, reps)
      setTyped('')
      const after = getState().active!.entries
      if (entryDone(after[i]!)) {
        const next = nextOpen(after, i)
        // A beat to see the last set land before moving on.
        if (next >= 0) timer.current = setTimeout(() => setIndex(next), 650)
      }
    },
    [i],
  )

  const press = useCallback(
    (key: string) => {
      const e = getState().active?.entries[i]
      if (!e) return
      if (key === 'back') {
        clearTimeout(timer.current)
        waiting.current = null
        setRecord(null)
        if (typed) return setTyped('')
        const back = e.done.length ? i : lastLogged(getState().active!.entries)
        if (back >= 0) {
          undoSet(back)
          setIndex(back)
        }
        return
      }
      if (entryDone(e)) return
      if (key === 'hit') return commit(Number(typed) || e.target)
      const next = typeDigit(typed, key)
      setTyped(next.value)
      clearTimeout(timer.current)
      waiting.current = next.commit === 'wait' ? { i, reps: Number(next.value) } : null
      if (next.commit === 'now') commit(Number(next.value))
      if (next.commit === 'wait') timer.current = setTimeout(() => commit(Number(next.value)), WAIT_MS)
    },
    [commit, i, typed],
  )

  // Real keyboards work too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sheet || editing !== null || e.metaKey || e.ctrlKey || e.altKey) return
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') press('back')
      else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button')) press('hit')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [press, sheet, editing])

  if (!entry) return <Summary session={session} onUndo={null} />
  const ex = exerciseById(entry.exercise)
  const muscles = musclesOf([entry.exercise])
  const side = flip?.id === entry.exercise ? flip.side : bestSide(muscles.main)
  const last = sameRange(historyFor(getState().sessions, entry.exercise, session.gym), entry.lo, entry.hi)[0]
  const change = (by: number) => changeEntry(i, (e) => ({ ...e, weight: Math.max(0, e.weight + by) }))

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

      <div className="flex shrink-0 gap-1.5 px-4 pt-2">
        {entries.map((e, k) => (
          <button
            key={k}
            type="button"
            aria-label={`${exerciseById(e.exercise).name}, ${e.done.length} of ${e.sets} sets`}
            aria-current={k === i ? 'step' : undefined}
            onClick={() => jump(k)}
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
        <Summary session={session} onUndo={() => press('back')} />
      ) : (
        <>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${i}-${entry.exercise}`}
              initial={still ? false : { opacity: 0, x: 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={still ? undefined : { opacity: 0, x: -28 }}
              transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
              className="flex min-h-0 flex-1 flex-col px-5"
            >
              <div className="flex items-start justify-between gap-2 pt-1">
                <h1 className="wide pt-1 text-head font-extrabold short:pt-2 short:text-title">{ex.name}</h1>
                <button
                  type="button"
                  onClick={() => setSheet('swap')}
                  className="tap -mr-2 flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2 text-sub font-semibold text-rope-ink"
                >
                  <ArrowLeftRight size={17} aria-hidden />
                  Swap
                </button>
              </div>
              <div className="flex min-h-0 flex-1 items-stretch gap-3">
                <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 pb-2 short:gap-1.5">
                  <div>
                    <button
                      type="button"
                      onClick={() => setSheet('weight')}
                      className="tap flex items-baseline gap-2 rounded-control text-left"
                    >
                      <span className="wide text-hero font-extrabold short:text-[2.75rem] short:leading-none">
                        <Num value={entry.weight} digits={1} />
                      </span>
                      <span className="text-sub font-semibold text-ink-2">
                        {ex.load === 'added' ? 'lb added' : ex.load === 'each hand' ? 'lb each' : 'lb'}
                        <span className="sr-only">, change the weight</span>
                      </span>
                    </button>
                    <div className="mt-2 flex gap-2 short:mt-1">
                      <IconButton label={`${ex.step} lb less`} onClick={() => change(-ex.step)} disabled={entry.weight <= 0}>
                        <Minus size={20} />
                      </IconButton>
                      <IconButton label={`${ex.step} lb more`} onClick={() => change(ex.step)}>
                        <Plus size={20} />
                      </IconButton>
                    </div>
                  </div>
                  <p className="text-sub text-ink-2">
                    {last ? (
                      <>
                        Last time <b className="font-semibold text-ink">{loadText(ex, last.sets.at(-1)!.weight)}</b> for{' '}
                        {setsText(last.sets)}
                      </>
                    ) : (
                      ex.cue
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFlip({ id: entry.exercise, side: side === 'front' ? 'back' : 'front' })}
                  aria-label={`Show the ${side === 'front' ? 'back' : 'front'} of the body`}
                  className="tap flex w-[36%] shrink-0 items-center justify-center rounded-card"
                >
                  <BodyMap {...muscles} side={side} className="h-full max-h-72 w-full" />
                </button>
              </div>
            </motion.div>
          </AnimatePresence>

          <ol className="no-bar flex shrink-0 gap-2 overflow-x-auto px-5 pt-1 pb-2" aria-label="Sets">
            {Array.from({ length: Math.max(entry.sets, entry.done.length) }, (_, k) => {
              const d = entry.done[k]
              const now = k === entry.done.length
              return (
                <li key={k} className="min-w-15 flex-1">
                  {d ? (
                    <motion.button
                      type="button"
                      initial={still ? false : { scale: 0.86 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                      onClick={() => setEditing(k)}
                      aria-label={`Set ${k + 1}: ${d.reps} reps at ${loadText(ex, d.weight)}. Edit`}
                      className="flex h-15 w-full flex-col items-center justify-center rounded-control bg-rope-soft"
                    >
                      <span className="text-title font-bold">{d.reps}</span>
                      <span className="text-cap font-medium text-ink-2">
                        {record === `${entry.exercise}-${k}` ? 'New best' : ex.load === 'added' && !d.weight ? 'reps' : `${d.weight} lb`}
                      </span>
                    </motion.button>
                  ) : (
                    <div
                      aria-current={now ? 'step' : undefined}
                      className={cn(
                        'relative flex h-15 flex-col items-center justify-center rounded-control',
                        now ? 'bg-surface' : 'bg-surface/50 text-ink-3',
                      )}
                    >
                      <span aria-live={now ? 'polite' : undefined} className={cn('text-title font-bold', now && !typed && 'text-ink-3')}>
                        {now && typed ? typed : entry.target}
                      </span>
                      <span className="text-cap font-medium text-ink-2">Set {k + 1}</span>
                      {now && <motion.span layoutId="set-tape" className="tape absolute -bottom-0.5 h-1.5 w-9" />}
                      {now && typed && (
                        <motion.span
                          aria-hidden
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: WAIT_MS / 1000, ease: 'linear' }}
                          className="absolute inset-x-3 top-1.5 h-0.5 origin-left rounded-full bg-rope"
                        />
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>

          <Rest total={entry.rest} />
          <Keypad
            target={typed ? Number(typed) : entry.target}
            canUndo={entries.some((e) => e.done.length)}
            typing={!!typed}
            onPress={press}
          />
        </>
      )}

      <SwapSheet
        open={sheet === 'swap'}
        onClose={() => setSheet(null)}
        index={i}
        onSwapped={() => jump(entry.done.length ? i + 1 : i)}
        onRemove={() => {
          removeExercise(i)
          setSheet(null)
        }}
      />
      <GymSheet open={sheet === 'gym'} onClose={() => setSheet(null)} />
      <WeightSheet open={sheet === 'weight'} onClose={() => setSheet(null)} index={i} />
      <EditSet index={i} set={editing} onClose={() => setEditing(null)} />
      <Sheet
        open={sheet === 'finish'}
        onClose={() => setSheet(null)}
        title="Finish early?"
        hint="Every set you logged is kept. The rest is skipped."
      >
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

function Rest({ total }: { total: number }) {
  const until = useStore((s) => s.restUntil)
  const now = useNow(250, until !== null)
  const left = until ? until - now : 0
  const rang = useRef<number | null>(null)
  useEffect(() => {
    if (!until || left > 0) return
    // Only ring if the rest just ended, not when someone comes back much later.
    if (rang.current !== until && left > -3000) beep()
    rang.current = until
    setState(() => ({ restUntil: null }))
  }, [until, left])
  const on = until !== null && left > 0
  return (
    <div
      className={cn('mx-5 mb-2 flex h-11 shrink-0 items-center gap-1 overflow-hidden rounded-control', on && 'bg-sunken')}
      role="timer"
      aria-label="Rest"
    >
      {on ? (
        <>
          <div className="relative flex h-full flex-1 items-center px-3.5">
            <span
              aria-hidden
              className="absolute inset-0 origin-left bg-rope-soft transition-transform duration-300 ease-linear"
              style={{ transform: `scaleX(${Math.min(1, left / (total * 1000))})` }}
            />
            <span className="relative text-sub font-semibold">
              Rest <span className="ml-1 text-body font-bold">{countdown(left)}</span>
            </span>
          </div>
          <button
            type="button"
            className="tap h-11 px-3 text-sub font-semibold"
            onClick={() => setState((s) => ({ restUntil: (s.restUntil ?? Date.now()) + 30_000 }))}
          >
            +30 s
          </button>
          <button
            type="button"
            className="tap h-11 px-3.5 text-sub font-semibold text-rope-ink"
            onClick={() => setState(() => ({ restUntil: null }))}
          >
            Skip
          </button>
        </>
      ) : (
        <span className="w-full text-center text-sub text-ink-2">Lift, then type your reps.</span>
      )}
    </div>
  )
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'hit']
function Keypad({ target, canUndo, typing, onPress }: { target: number; canUndo: boolean; typing: boolean; onPress: (k: string) => void }) {
  return (
    <div role="group" aria-label="Reps" className="grid shrink-0 grid-cols-3 gap-2 px-5">
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          disabled={k === 'back' && !canUndo && !typing}
          aria-label={k === 'back' ? (typing ? 'Clear' : 'Undo last set') : k === 'hit' ? `Did ${target} reps, save` : k}
          onClick={() => onPress(k)}
          className={cn(
            'grid h-[clamp(46px,7.4dvh,62px)] place-items-center rounded-control bg-surface text-head font-bold transition-[scale,background-color] duration-100 active:scale-95 active:bg-sunken disabled:opacity-40',
            k === 'hit' && 'bg-rope text-title text-on-rope active:bg-rope',
            k === 'back' && 'bg-transparent text-ink-2',
          )}
        >
          {k === 'back' ? (
            typing ? (
              <Delete size={24} aria-hidden />
            ) : (
              <span className="flex items-center gap-1.5 text-sub font-semibold">
                <Undo2 size={19} aria-hidden />
                Undo
              </span>
            )
          ) : k === 'hit' ? (
            `Did ${target}`
          ) : (
            k
          )}
        </button>
      ))}
    </div>
  )
}

function WeightSheet({ open, onClose, index }: { open: boolean; onClose: () => void; index: number }) {
  const entry = useStore((s) => s.active?.entries[index])
  const [value, setValue] = useState('')
  if (!entry) return null
  const ex = exerciseById(entry.exercise)
  const save = () => {
    const n = Number(value)
    if (value && Number.isFinite(n) && n >= 0 && n <= 2000) changeEntry(index, (e) => ({ ...e, weight: n }))
    setValue('')
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Set the weight"
      hint="It stays for the rest of this exercise, and next time starts from it."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
        className="flex flex-col gap-4"
      >
        <div className="rounded-card bg-surface pt-2 pb-1">
          <Dial
            label="Weight"
            unit="lb"
            min={0}
            max={600}
            step={2.5}
            major={25}
            value={entry.weight}
            start={entry.weight}
            onSet={(n) => {
              setValue('')
              changeEntry(index, (e) => ({ ...e, weight: n }))
            }}
          />
        </div>
        <Field
          label={
            ex.load === 'each hand'
              ? 'Or type pounds in each hand'
              : ex.load === 'added'
                ? 'Or type pounds added to bodyweight'
                : 'Or type pounds, bar included'
          }
          inputMode="decimal"
          type="number"
          step="any"
          min={0}
          max={2000}
          placeholder={String(entry.weight)}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <Button type="submit">Done</Button>
      </form>
    </Sheet>
  )
}

function EditSet({ index, set, onClose }: { index: number; set: number | null; onClose: () => void }) {
  const done = useStore((s) => (set === null ? undefined : s.active?.entries[index]?.done[set]))
  const [reps, setReps] = useState('')
  const [weight, setWeight] = useState('')
  const close = () => {
    setReps('')
    setWeight('')
    onClose()
  }
  const update = (change: 'save' | 'delete') => {
    changeEntry(index, (e) => ({
      ...e,
      done:
        change === 'delete'
          ? e.done.filter((_, k) => k !== set)
          : e.done.map((d, k) =>
              k === set
                ? {
                    ...d,
                    reps: Math.min(999, Math.max(0, Math.round(Number(reps || d.reps)))),
                    weight: Math.max(0, Number(weight || d.weight)),
                  }
                : d,
            ),
    }))
    close()
  }
  return (
    <Sheet open={set !== null} onClose={close} title={`Fix set ${(set ?? 0) + 1}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          update('save')
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex gap-3">
          <Field
            label="Reps"
            type="number"
            inputMode="numeric"
            min={0}
            max={999}
            placeholder={String(done?.reps ?? '')}
            value={reps}
            onChange={(e) => setReps(e.target.value)}
          />
          <Field
            label="Weight (lb)"
            type="number"
            inputMode="decimal"
            step="any"
            min={0}
            max={2000}
            placeholder={String(done?.weight ?? '')}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </div>
        <Button type="submit">Save set</Button>
        <Button look="danger" onClick={() => update('delete')}>
          Delete set
        </Button>
      </form>
    </Sheet>
  )
}

function Summary({ session, onUndo }: { session: Session; onUndo: (() => void) | null }) {
  const muscles = musclesOf(session.entries.filter((e) => e.done.length).map((e) => e.exercise))
  const sets = session.entries.reduce((t, e) => t + e.done.length, 0)
  const minutes = ((session.entries.flatMap((e) => e.done).at(-1)?.at ?? session.startedAt) - session.startedAt) / 60_000
  return (
    <div className="flex min-h-0 flex-1 flex-col px-5 pb-2">
      <h1 className="wide mt-2 text-large font-extrabold">{FOCUS_INFO[session.focus].name} day, done.</h1>
      <p className="mt-1 text-ink-2">
        {sets} sets in {duration(minutes)}. {Math.round(volume(session)).toLocaleString('en-US')} lb moved.
      </p>
      <div className="flex min-h-0 flex-1 items-center justify-center gap-4 py-4">
        <BodyMap {...muscles} side="front" className="h-full max-h-96 min-w-0 flex-1" />
        <BodyMap {...muscles} side="back" className="h-full max-h-96 min-w-0 flex-1" />
      </div>
      <Button onClick={finishAndGo}>Save workout</Button>
      {onUndo && (
        <Button look="plain" onClick={onUndo}>
          Undo last set
        </Button>
      )}
    </div>
  )
}
