import { AnimatePresence, motion } from 'motion/react'
import { Minus, Plus, SlidersHorizontal } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { exerciseById } from '../../../data/exercises.ts'
import { historyFor, isRecord, sameRange } from '../../../lib/progression.ts'
import { typeDigit, WAIT_MS } from '../../../lib/reps.ts'
import type { Entry, Session } from '../../../lib/schema.ts'
import { getState, useStore } from '../../../lib/store.ts'
import { entryDone, musclesOf, nextOpen } from '../../../lib/training.ts'
import { fromLift, jump, lb, lift } from '../../../lib/units.ts'
import { bestSide, BodyMap, type Side } from '../../../ui/BodyMap.tsx'
import { cn } from '../../../ui/cn.ts'
import { useStill } from '../../../ui/hooks.ts'
import { IconButton, Num } from '../../../ui/kit.tsx'
import { changeEntry, logSet, restFor, undoSet } from '../actions.ts'
import { armBeep } from '../beep.ts'
import { loadText, setsText } from '../format.ts'
import { Keypad, OneTap } from './Keypad.tsx'
import { Rest } from './Rest.tsx'
import { SetSheet, WeightSheet } from './sheets.tsx'

/** The exercise with the most recent set, or -1. */
const lastLogged = (entries: Entry[]): number =>
  entries.reduce((best, e, k) => (e.done.length && (best < 0 || e.done.at(-1)!.at > entries[best]!.done.at(-1)!.at) ? k : best), -1)

/** One exercise at a time, logged with the keypad or one big button. `onIndex` must not change between renders. */
export function One({
  session,
  i,
  onIndex,
  onChange,
  paused,
}: {
  session: Session
  i: number
  onIndex: (k: number) => void
  onChange: () => void
  paused: boolean
}) {
  const { entries } = session
  const entry = entries[i]!
  const how = useStore((s) => s.train.how)
  const [typed, setTyped] = useState('')
  const [sheet, setSheet] = useState<'weight' | null>(null)
  const [editing, setEditing] = useState<number | null>(null)
  const [flip, setFlip] = useState<{ id: string; side: Side } | null>(null)
  const [record, setRecord] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const still = useStill()

  // Digits still waiting when you leave are saved, not dropped.
  const waiting = useRef<{ i: number; reps: number } | null>(null)
  const flush = useCallback(() => {
    clearTimeout(timer.current)
    const w = waiting.current
    waiting.current = null
    if (w) logSet(w.i, w.reps)
  }, [])
  useEffect(() => flush, [flush])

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
      if (entryDone(after[i]!) && getState().train.next) {
        const next = nextOpen(after, i)
        // A beat to see the last set land before moving on.
        if (next >= 0) timer.current = setTimeout(() => onIndex(next), 650)
      }
    },
    [i, onIndex],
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
          onIndex(back)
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
    [commit, i, onIndex, typed],
  )

  // Real keyboards work too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (paused || sheet || editing !== null || document.querySelector('[role=dialog]') || e.metaKey || e.ctrlKey || e.altKey) return
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') press('back')
      else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button')) press('hit')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [press, paused, sheet, editing])

  // Another exercise was picked: save what was typed for the last one.
  const [at, setAt] = useState(i)
  if (at !== i) {
    setAt(i)
    setTyped('')
  }
  const before = useRef(i)
  useEffect(() => {
    if (before.current !== i) flush()
    before.current = i
  }, [flush, i])

  const ex = exerciseById(entry.exercise)
  const muscles = musclesOf([entry.exercise])
  const side = flip?.id === entry.exercise ? flip.side : bestSide(muscles.main)
  /** Never done here before, so the weight is only a guess. */
  const fresh = entry.weight > 0 && !entry.done.length && !historyFor(getState().sessions, entry.exercise, session.gym).length
  const last = sameRange(historyFor(getState().sessions, entry.exercise, session.gym), entry.lo, entry.hi)[0]
  const change = (by: 1 | -1) => changeEntry(i, (e) => ({ ...e, weight: Math.max(0, fromLift(lift(e.weight) + by * jump(ex.step))) }))
  const set = editing === null ? undefined : entry.done[editing]

  return (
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
            <h1 className="wide pt-1 text-head font-extrabold short:pt-2 short:text-title tight:line-clamp-1">{ex.name}</h1>
            <button
              type="button"
              onClick={onChange}
              className="tap -mr-2 flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2 text-sub font-semibold text-rope-ink"
            >
              <SlidersHorizontal size={17} aria-hidden />
              Change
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
                    <Num value={lift(entry.weight)} digits={2} />
                  </span>
                  <span className="text-sub font-semibold text-ink-2">
                    {lb()}
                    {ex.load === 'added' ? ' added' : ex.load === 'each hand' ? ' each' : ''}
                    <span className="sr-only">, change the weight</span>
                  </span>
                </button>
                <div className="mt-2 flex gap-2 short:mt-1">
                  <IconButton label={`${jump(ex.step)} ${lb()} less`} onClick={() => change(-1)} disabled={entry.weight <= 0}>
                    <Minus size={20} />
                  </IconButton>
                  <IconButton label={`${jump(ex.step)} ${lb()} more`} onClick={() => change(1)}>
                    <Plus size={20} />
                  </IconButton>
                </div>
              </div>
              <p className="text-sub text-ink-2 tight:hidden">
                {last ? (
                  <>
                    Last time <b className="font-semibold text-ink">{loadText(ex, last.sets.at(-1)!.weight)}</b> for {setsText(last.sets)}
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
                    {record === `${entry.exercise}-${k}`
                      ? 'New best'
                      : ex.load === 'added' && !d.weight
                        ? 'reps'
                        : `${lift(d.weight)} ${lb()}`}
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

      <Rest
        total={restFor(entry.rest)}
        hint={fresh ? 'First time? Set a weight that feels easy.' : how === 'tap' ? 'Lift, then save.' : 'Lift, then type your reps.'}
      />
      {how === 'tap' ? (
        <OneTap
          key={`${i}-${entry.exercise}-${entry.done.length}`}
          target={entry.done.at(-1)?.reps ?? entry.target}
          canUndo={entries.some((e) => e.done.length)}
          onSave={commit}
          onUndo={() => press('back')}
        />
      ) : (
        <Keypad
          target={typed ? Number(typed) : entry.target}
          canUndo={entries.some((e) => e.done.length)}
          typing={!!typed}
          onPress={press}
        />
      )}

      <WeightSheet open={sheet === 'weight'} onClose={() => setSheet(null)} index={i} />
      {set && (
        <SetSheet
          set={set}
          number={editing! + 1}
          onClose={() => setEditing(null)}
          onSave={(s) => {
            changeEntry(i, (e) => ({ ...e, done: e.done.map((d, k) => (k === editing ? s : d)) }))
            setEditing(null)
          }}
          onDelete={() => {
            changeEntry(i, (e) => ({ ...e, done: e.done.filter((_, k) => k !== editing) }))
            setEditing(null)
          }}
        />
      )}
    </>
  )
}
