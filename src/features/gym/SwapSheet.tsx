import { exerciseById, MUSCLE_NAMES, type Slot } from '../../data/exercises.ts'
import { equipmentAt } from '../../data/gyms.ts'
import { optionsFor } from '../../data/plan.ts'
import { nextSet, historyFor } from '../../lib/progression.ts'
import { useStore } from '../../lib/store.ts'
import { Button, List, Note, Row } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { swapExercise } from './actions.ts'
import { loadText } from './format.ts'

export function SwapSheet({
  open,
  onClose,
  index,
  onRemove,
  onSwapped,
}: {
  open: boolean
  onClose: () => void
  index: number
  onRemove: () => void
  onSwapped: () => void
}) {
  const active = useStore((s) => s.active)
  const checks = useStore((s) => s.checks)
  const sessions = useStore((s) => s.sessions)
  const entry = active?.entries[index]
  if (!active || !entry) return null
  const used = new Set(active.entries.map((e) => e.exercise))
  const options = optionsFor(entry.slot as Slot, equipmentAt(active.gym, checks)).filter((e) => !used.has(e.id))
  const now = exerciseById(entry.exercise)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Machine taken?"
      hint={`These also train ${now.main.map((m) => MUSCLE_NAMES[m].toLowerCase()).join(' and ')} and are at this gym.`}
    >
      {options.length ? (
        <List>
          {options.map((e) => (
            <Row
              key={e.id}
              title={e.name}
              detail={e.cue}
              trail={loadText(e, nextSet(e.id, entry.lo, entry.hi, entry.sets, historyFor(sessions, e.id, active.gym), active.date).weight)}
              onClick={() => {
                swapExercise(index, e.id)
                onSwapped()
                onClose()
              }}
            />
          ))}
        </List>
      ) : (
        <Note>Nothing else at this gym trains the same muscles. Come back to it later, or skip it.</Note>
      )}
      {!entry.done.length && active.entries.length > 1 && (
        <Button look="danger" className="mt-3 w-full" onClick={onRemove}>
          Skip {now.name.toLowerCase()} today
        </Button>
      )}
    </Sheet>
  )
}
