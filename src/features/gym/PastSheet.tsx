import { useState } from 'react'
import { exerciseById } from '../../data/exercises.ts'
import { gymById } from '../../data/gyms.ts'
import { FOCUS_INFO } from '../../data/plan.ts'
import { duration, relativeDay } from '../../lib/dates.ts'
import { volume } from '../../lib/progression.ts'
import type { LoggedSet, Session } from '../../lib/schema.ts'
import { setState, useStore } from '../../lib/store.ts'
import { lift, moved } from '../../lib/units.ts'
import { Button } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { SetSheet } from './live/sheets.tsx'

/** A finished workout. Tap any set to fix it. */
export function PastSheet({ session: opened, onClose }: { session: Session; onClose: () => void }) {
  const session = useStore((s) => s.sessions.find((x) => x.id === opened.id)) ?? opened
  const [sure, setSure] = useState(false)
  const [fix, setFix] = useState<{ i: number; k: number } | null>(null)
  const minutes = ((session.endedAt ?? session.startedAt) - session.startedAt) / 60_000
  const set = fix && session.entries[fix.i]?.done[fix.k]
  const change = (f: (done: LoggedSet[]) => LoggedSet[]) => {
    const entries = session.entries.map((e, i) => (i === fix?.i ? { ...e, done: f(e.done) } : e)).filter((e) => e.done.length)
    setState((s) => ({
      sessions: s.sessions.flatMap((x) => (x.id !== session.id ? [x] : entries.length ? [{ ...x, entries }] : [])),
    }))
    setFix(null)
    if (!entries.length) onClose()
  }
  return (
    <>
      <Sheet
        open
        onClose={onClose}
        title={`${FOCUS_INFO[session.focus].name}, ${relativeDay(session.date).toLowerCase()}`}
        hint={`${duration(minutes)} at ${gymById(session.gym).short}. ${moved(volume(session))} moved. Tap a set to fix it.`}
      >
        <ul className="divide-y divide-line rounded-card bg-surface px-4">
          {session.entries.map((e, i) => (
            <li key={i} className="py-3.5">
              <p className="font-semibold">{exerciseById(e.exercise).name}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {e.done.map((d, k) => (
                  <button
                    key={k}
                    type="button"
                    aria-label={`Set ${k + 1}: ${d.reps} reps at ${lift(d.weight)}. Edit`}
                    onClick={() => setFix({ i, k })}
                    className="tap min-h-11 rounded-control bg-sunken px-3.5 text-sub"
                  >
                    <b className="font-bold">{d.reps}</b>
                    {d.weight > 0 && <span className="text-ink-2"> at {lift(d.weight)}</span>}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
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
      {fix && set && (
        <SetSheet
          set={set}
          number={fix.k + 1}
          onClose={() => setFix(null)}
          onSave={(s) => change((done) => done.map((d, k) => (k === fix.k ? s : d)))}
          onDelete={() => change((done) => done.filter((_, k) => k !== fix.k))}
        />
      )}
    </>
  )
}
