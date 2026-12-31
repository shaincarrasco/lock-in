import { useState } from 'react'
import { exerciseById } from '../../../data/exercises.ts'
import type { LoggedSet } from '../../../lib/schema.ts'
import { useStore } from '../../../lib/store.ts'
import { fromLift, lb, lift, metric } from '../../../lib/units.ts'
import { Dial } from '../../../ui/Dial.tsx'
import { Button, Field } from '../../../ui/kit.tsx'
import { Sheet } from '../../../ui/Sheet.tsx'
import { changeEntry } from '../actions.ts'

export function WeightSheet({ open, onClose, index }: { open: boolean; onClose: () => void; index: number }) {
  const entry = useStore((s) => s.active?.entries[index])
  const [value, setValue] = useState('')
  if (!entry) return null
  const ex = exerciseById(entry.exercise)
  const unit = metric() ? 'kilos' : 'pounds'
  const save = () => {
    const n = Number(value)
    if (value && Number.isFinite(n) && n >= 0 && n <= 2000) changeEntry(index, (e) => ({ ...e, weight: fromLift(n) }))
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
            unit={lb()}
            min={0}
            max={metric() ? 270 : 600}
            step={metric() ? 1.25 : 2.5}
            major={metric() ? 10 : 25}
            value={lift(entry.weight)}
            start={lift(entry.weight)}
            onSet={(n) => {
              setValue('')
              changeEntry(index, (e) => ({ ...e, weight: fromLift(n) }))
            }}
          />
        </div>
        <Field
          label={
            ex.load === 'each hand'
              ? `Or type ${unit} in each hand`
              : ex.load === 'added'
                ? `Or type ${unit} added to bodyweight`
                : `Or type ${unit}, bar included`
          }
          inputMode="decimal"
          type="number"
          step="any"
          min={0}
          max={2000}
          placeholder={String(lift(entry.weight))}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <Button type="submit">Done</Button>
      </form>
    </Sheet>
  )
}

/** Fixes one set, in a workout that is running or one from the past. Mounted only while it is open. */
export function SetSheet({
  set,
  number,
  onClose,
  onSave,
  onDelete,
}: {
  set: LoggedSet
  number: number
  onClose: () => void
  onSave: (s: LoggedSet) => void
  onDelete: () => void
}) {
  const [reps, setReps] = useState('')
  const [weight, setWeight] = useState('')
  return (
    <Sheet open onClose={onClose} title={`Fix set ${number}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSave({
            ...set,
            reps: reps ? Math.min(999, Math.max(0, Math.round(Number(reps)))) : set.reps,
            weight: weight ? Math.min(2000, Math.max(0, fromLift(Number(weight)))) : set.weight,
          })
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
            placeholder={String(set.reps)}
            value={reps}
            onChange={(e) => setReps(e.target.value)}
          />
          <Field
            label={`Weight (${lb()})`}
            type="number"
            inputMode="decimal"
            step="any"
            min={0}
            max={2000}
            placeholder={String(lift(set.weight))}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </div>
        <Button type="submit">Save set</Button>
        <Button look="danger" onClick={onDelete}>
          Delete set
        </Button>
      </form>
    </Sheet>
  )
}
