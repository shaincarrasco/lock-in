import { Camera, Pill, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { addDays, type Day } from '../../lib/dates.ts'
import { useStore } from '../../lib/store.ts'
import { Button, List, Row } from '../../ui/kit.tsx'
import { addSaved, removeFood, repeat } from './actions.ts'
import { PhotoSheet } from './PhotoSheet.tsx'
import { SearchSheet } from './SearchSheet.tsx'

/** Every way to add food: a photo, a search, or one tap on something eaten lately. */
export function AddFood({ day }: { day: Day }) {
  const foods = useStore((s) => s.foods)
  const [sheet, setSheet] = useState<'photo' | 'search' | null>(null)
  const repeats = useMemo(() => {
    const seen = new Set(foods.filter((f) => f.date === day).map((f) => f.name))
    const since = addDays(day, -21)
    return foods
      .filter((f) => f.date >= since && f.source !== 'supplement')
      .reverse()
      .filter((f) => !seen.has(f.name) && seen.add(f.name))
      .slice(0, 8)
  }, [foods, day])
  return (
    <>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Button className="min-h-16" onClick={() => setSheet('photo')}>
          <Camera size={22} aria-hidden />
          Photo
        </Button>
        <Button look="soft" className="min-h-16" onClick={() => setSheet('search')}>
          <Search size={21} aria-hidden />
          Search
        </Button>
      </div>

      {repeats.length > 0 && (
        <div className="no-bar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Add again">
          {repeats.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => repeat(day, f)}
              aria-label={`Add ${f.name} again`}
              className="tap flex min-h-11 max-w-56 shrink-0 items-center gap-1.5 rounded-full bg-surface pr-4 pl-3 text-sub font-semibold"
            >
              <Plus size={16} className="shrink-0 text-rope-ink" aria-hidden />
              <span className="truncate">{f.name}</span>
            </button>
          ))}
        </div>
      )}
      <PhotoSheet open={sheet === 'photo'} day={day} onClose={() => setSheet(null)} />
      <SearchSheet open={sheet === 'search'} day={day} onClose={() => setSheet(null)} />
    </>
  )
}

/** Supplements, one tap each. */
export function Stack({ day }: { day: Day }) {
  const foods = useStore((s) => s.foods)
  const saved = useStore((s) => s.saved)
  const stack = saved.filter((f) => f.supplement)
  const list = foods.filter((f) => f.date === day)
  return (
    <List>
      {stack.map((f) => {
        const taken = list.filter((x) => x.ref === f.id)
        return (
          <Row
            key={f.id}
            lead={<Pill size={20} className="text-ink-3" aria-hidden />}
            title={f.name}
            detail={f.portion}
            trail={
              <button
                type="button"
                onClick={() => (taken.length ? removeFood(taken.at(-1)!) : addSaved(day, f))}
                aria-pressed={taken.length > 0}
                aria-label={`${taken.length ? 'Taken' : 'Take'} ${f.name}`}
                className={`tap min-h-11 rounded-full px-4 font-semibold ${taken.length ? 'bg-rope text-on-rope' : 'bg-sunken text-ink'}`}
              >
                {taken.length ? 'Taken' : 'Take'}
              </button>
            }
          />
        )
      })}
    </List>
  )
}
