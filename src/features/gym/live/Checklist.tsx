import { Check, Plus, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { exerciseById } from '../../../data/exercises.ts'
import type { Session } from '../../../lib/schema.ts'
import { cn } from '../../../ui/cn.ts'
import { Button, IconButton } from '../../../ui/kit.tsx'
import { changeEntry, logSet, restFor } from '../actions.ts'
import { armBeep } from '../beep.ts'
import { loadText } from '../format.ts'
import { Rest } from './Rest.tsx'
import { SetSheet, WeightSheet } from './sheets.tsx'

/** The whole workout on one scroll. Tap a set when it is done, tap it again to fix it. */
export function Checklist({ session, onChange, onAdd }: { session: Session; onChange: (i: number) => void; onAdd: () => void }) {
  const [weight, setWeight] = useState<number | null>(null)
  const [fix, setFix] = useState<{ i: number; k: number } | null>(null)
  const set = fix && session.entries[fix.i]?.done[fix.k]
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-2 pb-4">
        <ol className="divide-y divide-line">
          {session.entries.map((e, i) => {
            const ex = exerciseById(e.exercise)
            return (
              <li key={i} className="py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-title font-bold">{ex.name}</h2>
                    <button type="button" onClick={() => setWeight(i)} className="tap flex min-h-11 items-center gap-2 text-rope-ink">
                      <b className="font-semibold">{loadText(ex, e.weight)}</b>
                      <span className="sr-only">, change the weight for {ex.name}</span>
                    </button>
                  </div>
                  <IconButton label={`Change ${ex.name}`} onClick={() => onChange(i)}>
                    <SlidersHorizontal size={19} />
                  </IconButton>
                </div>
                <div role="group" aria-label={`${ex.name} sets`} className="mt-1 flex flex-wrap gap-2">
                  {Array.from({ length: Math.max(e.sets, e.done.length) }, (_, k) => {
                    const d = e.done[k]
                    return (
                      <button
                        key={k}
                        type="button"
                        // Sets fill from the left, whichever one is tapped.
                        onClick={() => {
                          if (d) return setFix({ i, k })
                          armBeep()
                          logSet(i, e.done.at(-1)?.reps ?? e.target)
                        }}
                        aria-label={d ? `Set ${k + 1}: ${d.reps} reps. Edit` : `Set ${k + 1}, ${e.target} reps, mark done`}
                        className={cn(
                          'tap flex h-14 min-w-15 flex-1 items-center justify-center gap-1 rounded-control text-title font-bold',
                          d ? 'bg-rope text-on-rope' : 'bg-surface text-ink-2',
                        )}
                      >
                        {d && <Check size={17} strokeWidth={3} aria-hidden />}
                        {d ? d.reps : e.target}
                      </button>
                    )
                  })}
                </div>
              </li>
            )
          })}
        </ol>
        <Button look="soft" className="mt-2 w-full" onClick={onAdd}>
          <Plus size={19} aria-hidden />
          Add an exercise
        </Button>
      </div>
      <Rest total={restFor(120)} hint="Tap a set when it is done." />
      <WeightSheet open={weight !== null} onClose={() => setWeight(null)} index={weight ?? 0} />
      {fix && set && (
        <SetSheet
          set={set}
          number={fix.k + 1}
          onClose={() => setFix(null)}
          onSave={(s) => {
            changeEntry(fix.i, (e) => ({ ...e, done: e.done.map((d, k) => (k === fix.k ? s : d)) }))
            setFix(null)
          }}
          onDelete={() => {
            changeEntry(fix.i, (e) => ({ ...e, done: e.done.filter((_, k) => k !== fix.k) }))
            setFix(null)
          }}
        />
      )}
    </>
  )
}
