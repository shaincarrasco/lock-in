import { useState } from 'react'
import { NUTRIENTS } from '../../data/nutrients.ts'
import type { SavedFood } from '../../lib/schema.ts'
import { newId, setState } from '../../lib/store.ts'
import { Button, Field } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'

const MAIN = ['kcal', 'protein', 'carbs', 'fat']

export function CustomFoodSheet({
  open,
  name: initial = '',
  supplement = false,
  onClose,
  onSaved,
}: {
  open: boolean
  name?: string
  supplement?: boolean
  onClose: () => void
  onSaved: (f: SavedFood) => void
}) {
  return open ? <Form initial={initial} supplement={supplement} onClose={onClose} onSaved={onSaved} /> : null
}
function Form({
  initial,
  supplement,
  onClose,
  onSaved,
}: {
  initial: string
  supplement: boolean
  onClose: () => void
  onSaved: (f: SavedFood) => void
}) {
  const [name, setName] = useState(initial)
  const [portion, setPortion] = useState(supplement ? '1 serving' : '')
  const [values, setValues] = useState<Record<string, string>>({})
  const input = (key: string) => {
    const n = NUTRIENTS.find((x) => x.key === key)!
    return (
      <Field
        key={key}
        label={`${n.name}${n.unit === 'kcal' ? '' : ` (${n.unit})`}`}
        type="number"
        inputMode="decimal"
        step="any"
        min={0}
        value={values[key] ?? ''}
        onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
      />
    )
  }
  const save = () => {
    const food: SavedFood = {
      id: newId(),
      name: name.trim(),
      portion: portion.trim() || '1 serving',
      supplement,
      amounts: NUTRIENTS.map((n) => (values[n.key] ? Math.max(0, Number(values[n.key]) || 0) : null)),
    }
    setState((s) => ({ saved: [...s.saved, food] }))
    onSaved(food)
  }
  const rest = NUTRIENTS.filter((n) => !MAIN.includes(n.key))
  return (
    <Sheet
      open
      onClose={onClose}
      title={supplement ? 'New supplement' : 'Your own food'}
      hint="Copy the label. Leave anything it does not list empty."
      footer={
        <Button className="w-full" disabled={!name.trim()} onClick={save}>
          Save and add
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        <Field label="Portion" value={portion} maxLength={60} placeholder="1 bar" onChange={(e) => setPortion(e.target.value)} />
        {!supplement && <div className="grid grid-cols-2 gap-3">{MAIN.map(input)}</div>}
        <details open={supplement} className="rounded-card bg-surface px-4">
          <summary className="flex min-h-13 items-center font-semibold">Vitamins and minerals</summary>
          <div className="grid grid-cols-2 items-end gap-3 pb-4">{rest.map((n) => input(n.key))}</div>
        </details>
      </div>
    </Sheet>
  )
}
