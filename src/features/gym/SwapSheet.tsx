import { ArrowDown, ArrowUp, Minus, Plus, SkipForward } from 'lucide-react'
import { exerciseById, MUSCLE_NAMES, type Slot } from '../../data/exercises.ts'
import { equipmentAt } from '../../data/gyms.ts'
import { optionsFor } from '../../data/plan.ts'
import { liftFor } from '../../lib/form/lifts.ts'
import { useStore } from '../../lib/store.ts'
import { asPlanned, makeEntry } from '../../lib/training.ts'
import { go } from '../../ui/hooks.ts'
import { Button, IconButton, List, Note, Num, Row } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { changeSets, moveExercise, removeExercise, swapExercise } from './actions.ts'
import { loadText } from './format.ts'

/** Everything that can change about one exercise during a workout. */
export function SwapSheet({
  open,
  onClose,
  index,
  onIndex,
  onAdd,
}: {
  open: boolean
  onClose: () => void
  index: number
  onIndex: (i: number) => void
  onAdd: () => void
}) {
  const active = useStore((s) => s.active)
  const checks = useStore((s) => s.checks)
  const sessions = useStore((s) => s.sessions)
  const entry = active?.entries[index]
  if (!active || !entry) return null
  const used = new Set(active.entries.map((e) => e.exercise))
  const options = optionsFor(entry.slot as Slot, equipmentAt(active.gym, checks)).filter((e) => !used.has(e.id))
  const now = exerciseById(entry.exercise)
  const lift = liftFor(entry.exercise)
  const count = active.entries.length
  const move = (by: number) => {
    moveExercise(index, by)
    onIndex(index + by)
  }
  return (
    <Sheet open={open} onClose={onClose} title={now.name}>
      <List>
        <Row
          title="Sets"
          trail={
            <span className="-mr-1 flex items-center gap-1">
              <IconButton
                label="One set less"
                onClick={() => changeSets(index, -1)}
                disabled={entry.sets <= Math.max(1, entry.done.length)}
              >
                <Minus size={19} />
              </IconButton>
              <b className="w-9 text-center text-title font-bold text-ink">
                <Num value={entry.sets} />
              </b>
              <IconButton label="One set more" onClick={() => changeSets(index, 1)} disabled={entry.sets >= 20}>
                <Plus size={19} />
              </IconButton>
            </span>
          }
        />
        {count > 1 && (
          <Row
            title="Order"
            detail={`${index + 1} of ${count}`}
            trail={
              <span className="-mr-1 flex gap-2">
                <IconButton label="Do it sooner" onClick={() => move(-1)} disabled={index === 0}>
                  <ArrowUp size={19} />
                </IconButton>
                <IconButton label="Do it later" onClick={() => move(1)} disabled={index === count - 1}>
                  <ArrowDown size={19} />
                </IconButton>
              </span>
            }
          />
        )}
      </List>
      <div className="mt-3 flex gap-2">
        <Button look="soft" className="flex-1" onClick={onAdd}>
          <Plus size={18} aria-hidden />
          Add another
        </Button>
        {!entry.done.length && count > 1 && (
          <Button
            look="soft"
            className="flex-1"
            onClick={() => {
              removeExercise(index)
              onClose()
            }}
          >
            <SkipForward size={18} aria-hidden />
            Skip this
          </Button>
        )}
      </div>

      {lift && (
        <List className="mt-3">
          <Row title="Check my form" detail="Film a set and see what to fix" chevron onClick={() => go(`form?lift=${lift}`)} />
        </List>
      )}

      <h3 className="mt-7 text-title font-bold">Swap it</h3>
      {options.length ? (
        <>
          <p className="mt-1 mb-2.5 text-sub text-ink-2">
            These also train {now.main.map((m) => MUSCLE_NAMES[m].toLowerCase()).join(' and ')} and are at this gym.
          </p>
          <List>
            {options.map((e) => (
              <Row
                key={e.id}
                title={e.name}
                detail={e.cue}
                trail={loadText(e, makeEntry(e.id, asPlanned(entry, active), sessions, active.gym, active.date).weight)}
                onClick={() => {
                  swapExercise(index, e.id)
                  onIndex(entry.done.length ? index + 1 : index)
                  onClose()
                }}
              />
            ))}
          </List>
        </>
      ) : (
        <div className="mt-2.5">
          <Note>Nothing else at this gym trains the same muscles. Use Add another to pick anything you like.</Note>
        </div>
      )}
    </Sheet>
  )
}
