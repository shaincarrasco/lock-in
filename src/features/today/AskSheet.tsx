import { useState } from 'react'
import { metric } from '../../lib/units.ts'
import { Button, Field } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'

export function AskSheet({
  kind,
  current,
  onClose,
  onSave,
}: {
  kind: 'sleep' | 'weight'
  current: number | undefined
  onClose: () => void
  onSave: (n: number) => void
}) {
  const [v, setV] = useState('')
  const max = kind === 'sleep' ? 24 : 1000
  const n = Number(v)
  const ok = v !== '' && n > 0 && n <= max
  return (
    <Sheet open onClose={onClose} title={kind === 'sleep' ? 'How long did you sleep?' : 'What do you weigh?'}>
      {kind === 'sleep' && (
        <div className="mb-4 grid grid-cols-4 gap-2">
          {[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5].map((h) => (
            <Button key={h} look="soft" className="h-13 bg-surface" onClick={() => onSave(h)}>
              {h} h
            </Button>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (ok) onSave(n)
        }}
        className="flex flex-col gap-4"
      >
        <Field
          label={kind === 'sleep' ? 'Or type hours' : metric() ? 'Kilograms' : 'Pounds'}
          type="number"
          inputMode="decimal"
          step="any"
          min={0}
          max={max}
          autoFocus={kind !== 'sleep'}
          placeholder={current ? String(current) : ''}
          value={v}
          onChange={(e) => setV(e.target.value)}
        />
        <Button type="submit" disabled={!ok}>
          Save
        </Button>
      </form>
    </Sheet>
  )
}
