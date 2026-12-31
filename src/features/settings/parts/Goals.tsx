import { useState } from 'react'
import type { State } from '../../../lib/schema.ts'
import { newId, setState, useStore } from '../../../lib/store.ts'
import { drink, fromWater, water } from '../../../lib/units.ts'
import { Button, Field, List, Row } from '../../../ui/kit.tsx'

const GOALS: { key: keyof State['goals']; label: string }[] = [
  { key: 'kcal', label: 'Calories' },
  { key: 'protein', label: 'Protein (g)' },
  { key: 'carbs', label: 'Carbs (g)' },
  { key: 'fat', label: 'Fat (g)' },
  { key: 'water', label: 'Water' },
  { key: 'sleep', label: 'Sleep (hours)' },
]

export function Goals() {
  const s = useStore((x) => x)
  return (
    <div className="grid grid-cols-2 gap-3">
      {GOALS.map((g) => (
        <Field
          key={`${g.key}${s.goals[g.key]}`}
          label={g.key === 'water' ? `Water (${drink()})` : g.label}
          type="number"
          inputMode="decimal"
          min={0}
          defaultValue={g.key === 'water' ? water(s.goals.water) : s.goals[g.key]}
          onBlur={(e) => {
            const n = Number(e.target.value)
            if (e.target.value && n >= 0 && n < 20000)
              setState((x) => ({ goals: { ...x.goals, [g.key]: g.key === 'water' ? fromWater(n) : n } }))
          }}
        />
      ))}
    </div>
  )
}

export function HabitList() {
  const s = useStore((x) => x)
  const [habit, setHabit] = useState('')
  return (
    <>
      <List>
        {s.habits.map((h) => (
          <Row
            key={h.id}
            title={h.name}
            trail={
              <button
                type="button"
                aria-label={`Remove ${h.name}`}
                className="tap min-h-11 px-2 font-semibold text-bad"
                onClick={() => setState((x) => ({ habits: x.habits.filter((y) => y.id !== h.id) }))}
              >
                Remove
              </button>
            }
          />
        ))}
      </List>
      <form
        className="mt-3 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!habit.trim()) return
          setState((x) => ({ habits: [...x.habits, { id: newId(), name: habit.trim() }] }))
          setHabit('')
        }}
      >
        <Field label="New habit" value={habit} maxLength={60} placeholder="Meditate" onChange={(e) => setHabit(e.target.value)} />
        <Button type="submit" look="soft" className="h-12" disabled={!habit.trim()}>
          Add
        </Button>
      </form>
    </>
  )
}
