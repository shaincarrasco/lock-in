import { Search } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import type { Day } from '../../lib/dates.ts'
import { COMMON, loadAll, search, type Food } from '../../lib/foods.ts'
import { useStore } from '../../lib/store.ts'
import { Button, List, Note, Row } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { calories, KCAL, PROTEIN, scale, show } from '../../data/nutrients.ts'
import { addSaved } from './actions.ts'
import { CustomFoodSheet } from './CustomFoodSheet.tsx'
import { PortionSheet } from './PortionSheet.tsx'

const brief = (f: Food) => {
  const a = scale(f.per100, f.grams)
  return `${f.portion}, ${show(a[KCAL] ?? 0)} cal, ${show(a[PROTEIN] ?? 0)} g protein`
}

export function SearchSheet({ open, day, onClose }: { open: boolean; day: Day; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [full, setFull] = useState<Food[] | null>(null)
  const [offline, setOffline] = useState(false)
  const [picked, setPicked] = useState<Food | null>(null)
  const [making, setMaking] = useState(false)
  const saved = useStore((s) => s.saved)
  const q = useDeferredValue(query.trim())

  useEffect(() => {
    if (!open || full) return
    let on = true
    loadAll().then(
      (f) => on && (setFull(f), setOffline(false)),
      () => on && setOffline(true),
    )
    return () => {
      on = false
    }
  }, [open, full])

  const mine = saved.filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase()))
  const common = useMemo(() => (q ? search(COMMON, q, 12) : COMMON.slice(0, 0)), [q])
  const more = useMemo(() => (q.length > 1 && full ? search(full, q, 30) : []), [q, full])
  const close = () => {
    onClose()
    setTimeout(() => setQuery(''), 300)
  }
  return (
    <>
      <Sheet open={open} onClose={close} title="Add food">
        <div className="sticky top-0 z-10 -mx-1 bg-bg px-1 pt-1 pb-3">
          <label className="flex h-13 items-center gap-2.5 rounded-control border border-line bg-surface px-3.5 focus-within:outline-3 focus-within:outline-rope-ink">
            <Search size={20} className="shrink-0 text-ink-3" aria-hidden />
            <span className="sr-only">Search foods</span>
            <input
              autoFocus
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              placeholder="Chicken, oatmeal, latte"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-full min-w-0 flex-1 bg-transparent outline-none [&::-webkit-search-cancel-button]:hidden"
            />
          </label>
        </div>
        <div className="min-h-[52dvh]">
          {mine.length > 0 && (
            <>
              <h3 className="mb-2 font-bold">Yours</h3>
              <List className="mb-5">
                {mine.map((f) => (
                  <Row
                    key={f.id}
                    title={f.name}
                    detail={`${f.portion}, ${calories(f.amounts)}`}
                    onClick={() => {
                      addSaved(day, f)
                      close()
                    }}
                  />
                ))}
              </List>
            </>
          )}
          {common.length > 0 && (
            <List className="mb-5">
              {common.map((f) => (
                <Row key={f.id} title={f.name} detail={brief(f)} onClick={() => setPicked(f)} />
              ))}
            </List>
          )}
          {more.length > 0 && (
            <>
              <h3 className="mb-2 font-bold">More from USDA</h3>
              <List className="mb-5">
                {more.map((f) => (
                  <Row key={f.id} title={f.name} detail={brief(f)} onClick={() => setPicked(f)} />
                ))}
              </List>
            </>
          )}
          {offline && q && <Note>The full food list needs a connection the first time. Common foods still work.</Note>}
          {!q && !mine.length && (
            <p className="px-1 text-ink-2">Search over 8,000 foods. Anything you add once shows up on the Food page for one-tap repeats.</p>
          )}
          {q && !common.length && !more.length && !mine.length && (full || offline) && (
            <p className="px-1 text-ink-2">Nothing matches "{q}". Try fewer words, or make your own.</p>
          )}
          <Button look="plain" className="mt-1 w-full" onClick={() => setMaking(true)}>
            Make your own food
          </Button>
        </div>
      </Sheet>
      {picked && (
        <PortionSheet
          key={picked.id}
          food={picked}
          day={day}
          onClose={() => setPicked(null)}
          onAdded={() => {
            setPicked(null)
            close()
          }}
        />
      )}
      <CustomFoodSheet
        open={making}
        name={q}
        onClose={() => setMaking(false)}
        onSaved={(f) => {
          setMaking(false)
          addSaved(day, f)
          close()
        }}
      />
    </>
  )
}
