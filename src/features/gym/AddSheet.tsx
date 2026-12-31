import { Plus } from 'lucide-react'
import { useState } from 'react'
import { EXERCISES, exerciseById, MUSCLE_NAMES, type Exercise, type Muscle } from '../../data/exercises.ts'
import { equipmentAt } from '../../data/gyms.ts'
import type { OwnMove } from '../../lib/schema.ts'
import { newId, setState, useStore } from '../../lib/store.ts'
import { Button, Field, List, Row, Select } from '../../ui/kit.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { addExercise } from './actions.ts'

const muscle = (e: Exercise) => (e.main[0] ? MUSCLE_NAMES[e.main[0]] : 'Your own')

/** Any exercise this gym can do, or one of your own. */
export function AddSheet({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: () => void }) {
  return open ? <Body onClose={onClose} onAdded={onAdded} /> : null
}
function Body({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const active = useStore((s) => s.active)
  const checks = useStore((s) => s.checks)
  const moves = useStore((s) => s.moves)
  const [find, setFind] = useState('')
  const [making, setMaking] = useState(false)
  if (!active) return null
  const equipment = equipmentAt(active.gym, checks)
  const used = new Set(active.entries.map((e) => e.exercise))
  const own = moves.filter((m) => !m.gone).map((m) => exerciseById(m.id))
  const words = find.toLowerCase().trim()
  const list = [...own, ...EXERCISES.filter((e) => e.needs.every((n) => equipment.has(n)))]
    .filter((e) => !used.has(e.id) && `${e.name} ${muscle(e)}`.toLowerCase().includes(words))
    .sort((a, b) => Number(b.slot === 'own') - Number(a.slot === 'own') || muscle(a).localeCompare(muscle(b)))
  const add = (id: string) => {
    addExercise(id)
    onAdded()
  }
  if (making) return <MoveSheet start={find} onClose={() => setMaking(false)} onSaved={add} />
  return (
    <Sheet open onClose={onClose} title="Add an exercise">
      <Field label="Find one" type="search" value={find} placeholder="Chest, curl" onChange={(e) => setFind(e.target.value)} />
      <Button look="soft" className="mt-3 w-full" onClick={() => setMaking(true)}>
        <Plus size={18} aria-hidden />
        Make your own
      </Button>
      {list.length > 0 ? (
        <List className="mt-3">
          {list.map((e) => (
            <Row key={e.id} title={e.name} detail={muscle(e)} onClick={() => add(e.id)} />
          ))}
        </List>
      ) : (
        <p className="mt-4 text-center text-ink-2">Nothing here by that name.</p>
      )}
    </Sheet>
  )
}

const LOADS = [
  { value: 'total', label: 'Total' },
  { value: 'each hand', label: 'Each hand' },
  { value: 'added', label: 'Bodyweight' },
] as const

/** A new exercise, or a change to one you made. */
export function MoveSheet({
  move,
  start = '',
  onClose,
  onSaved,
}: {
  move?: OwnMove
  start?: string
  onClose: () => void
  onSaved: (id: string) => void
}) {
  const [name, setName] = useState(move?.name ?? start)
  const [main, setMain] = useState<string>(move?.main ?? 'chest')
  const [load, setLoad] = useState<OwnMove['load']>(move?.load ?? 'total')
  const save = () => {
    if (!name.trim()) return
    const next: OwnMove = { id: move?.id ?? `own-${newId()}`, name: name.trim(), main, load }
    setState((s) => ({ moves: move ? s.moves.map((m) => (m.id === move.id ? next : m)) : [...s.moves, next] }))
    onSaved(next.id)
  }
  return (
    <Sheet open onClose={onClose} title={move ? 'Your exercise' : 'Make your own'}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <Field label="Name" value={name} maxLength={60} placeholder="Landmine press" onChange={(e) => setName(e.target.value)} />
        <Select label="Works mostly" value={main} onChange={(e) => setMain(e.target.value)}>
          {(Object.keys(MUSCLE_NAMES) as Muscle[]).map((m) => (
            <option key={m} value={m}>
              {MUSCLE_NAMES[m]}
            </option>
          ))}
        </Select>
        <div>
          <p className="mb-1.5 text-sub font-semibold">Weight counts as</p>
          <Segmented label="Weight counts as" value={load} onChange={setLoad} options={LOADS} />
        </div>
        <Button type="submit" disabled={!name.trim()}>
          Save
        </Button>
        {move && (
          <Button
            look="danger"
            onClick={() => {
              setState((s) => ({ moves: s.moves.map((m) => (m.id === move.id ? { ...m, gone: true } : m)) }))
              onClose()
            }}
          >
            Remove it. Past workouts keep it
          </Button>
        )}
      </form>
    </Sheet>
  )
}
