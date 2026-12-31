import { useState } from 'react'
import { CARBS, FAT, KCAL, PROTEIN, scale, show, type Amounts } from '../../data/nutrients.ts'
import type { Day } from '../../lib/dates.ts'
import { timesPortion } from '../../lib/portion.ts'
import type { Food } from '../../lib/foods.ts'
import { cn } from '../../ui/cn.ts'
import { Button, Field } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { addFood } from './actions.ts'

const TIMES = [0.5, 1, 1.5, 2, 3]
const label = (n: number) => (n === 0.5 ? '½' : n === 1.5 ? '1½' : String(n))

export function MacroLine({ amounts }: { amounts: Amounts }) {
  const v = (i: number) => (typeof amounts[i] === 'number' ? show(amounts[i]!) : '?')
  return (
    <dl className="grid grid-cols-4 gap-2 rounded-card bg-surface px-2 py-3.5 text-center">
      {[
        ['Calories', KCAL, ''],
        ['Protein', PROTEIN, ' g'],
        ['Carbs', CARBS, ' g'],
        ['Fat', FAT, ' g'],
      ].map(([name, i, unit]) => (
        <div key={name} className="flex flex-col-reverse">
          <dt className="text-foot text-ink-2">{name}</dt>
          <dd className="text-title font-bold">
            {v(i as number)}
            <span className="text-sub font-semibold text-ink-2">{unit}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function PortionSheet({ food, day, onClose, onAdded }: { food: Food; day: Day; onClose: () => void; onAdded: () => void }) {
  const [times, setTimes] = useState(1)
  const [typed, setTyped] = useState('')
  const grams = typed ? Number(typed) || 0 : food.grams * times
  const portion = typed ? `${typed} g` : timesPortion(food.portion, times)
  return (
    <Sheet
      open
      onClose={onClose}
      title={food.name}
      hint={`One portion is ${food.portion} (${Math.round(food.grams)} g)`}
      footer={
        <Button
          className="w-full"
          disabled={grams <= 0 || grams > 5000}
          onClick={() => {
            addFood(day, food, grams, portion)
            onAdded()
          }}
        >
          Add
        </Button>
      }
    >
      <div className="mb-4 flex gap-2" role="radiogroup" aria-label="Portions">
        {TIMES.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={!typed && t === times}
            onClick={() => {
              setTimes(t)
              setTyped('')
            }}
            className={cn(
              'tap h-13 flex-1 rounded-control text-body font-bold',
              !typed && t === times ? 'bg-rope text-on-rope' : 'bg-surface',
            )}
          >
            {label(t)}
          </button>
        ))}
      </div>
      <MacroLine amounts={scale(food.per100, grams)} />
      <div className="mt-4">
        <Field
          label="Or weigh it (grams)"
          type="number"
          inputMode="decimal"
          min={0}
          max={5000}
          placeholder={String(Math.round(food.grams * times))}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
      </div>
    </Sheet>
  )
}
