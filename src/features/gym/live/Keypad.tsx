import { Delete, Minus, Plus, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../../../ui/cn.ts'
import { Button, Num } from '../../../ui/kit.tsx'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'hit']
export function Keypad({
  target,
  canUndo,
  typing,
  onPress,
}: {
  target: number
  canUndo: boolean
  typing: boolean
  onPress: (k: string) => void
}) {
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

/** For people who mostly hit the target: one big button, and a nudge up or down when they did not. */
export function OneTap({
  target,
  canUndo,
  onSave,
  onUndo,
}: {
  target: number
  canUndo: boolean
  onSave: (reps: number) => void
  onUndo: () => void
}) {
  const [reps, setReps] = useState(target)
  const step = (by: number) => setReps((r) => Math.min(999, Math.max(0, r + by)))
  const side = 'tap grid h-22 w-20 shrink-0 place-items-center rounded-card bg-surface active:bg-sunken short:h-18'
  return (
    <div role="group" aria-label="Reps" className="shrink-0 px-5">
      <div className="flex gap-2">
        <button type="button" aria-label="One rep less" className={side} onClick={() => step(-1)}>
          <Minus size={26} aria-hidden />
        </button>
        <div className="flex h-22 flex-1 flex-col items-center justify-center rounded-card bg-surface short:h-18" aria-live="polite">
          <span className="wide text-large font-extrabold">
            <Num value={reps} />
          </span>
          <span className="text-sub text-ink-2">reps</span>
        </div>
        <button type="button" aria-label="One rep more" className={side} onClick={() => step(1)}>
          <Plus size={26} aria-hidden />
        </button>
      </div>
      <Button className="mt-2 min-h-18 w-full text-title" onClick={() => onSave(reps)}>
        Save {reps} {reps === 1 ? 'rep' : 'reps'}
      </Button>
      <Button look="plain" className="mt-1 w-full text-ink-2" disabled={!canUndo} onClick={onUndo}>
        <Undo2 size={19} aria-hidden />
        Undo last set
      </Button>
    </div>
  )
}
