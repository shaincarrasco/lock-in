import { Camera, Pill, Plus, Search, UtensilsCrossed } from 'lucide-react'
import { useMemo, useState } from 'react'
import { calories, CARBS, FAT, KCAL, NUTRIENTS, PROTEIN, show, total } from '../../data/nutrients.ts'
import { addDays } from '../../lib/dates.ts'
import type { FoodEntry } from '../../lib/schema.ts'
import { setState, useStore } from '../../lib/store.ts'
import { DayNav } from '../../ui/DayNav.tsx'
import { useToday } from '../../ui/hooks.ts'
import { Button, Empty, List, Num, Page, Rope, Row, Section, TextButton } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { addSaved, removeFood, removeSaved, repeat, resize } from './actions.ts'
import { CustomFoodSheet } from './CustomFoodSheet.tsx'
import { MacroLine } from './PortionSheet.tsx'
import { PhotoSheet } from './PhotoSheet.tsx'
import { SearchSheet } from './SearchSheet.tsx'

export function FoodPage() {
  const today = useToday()
  const [picked, setPicked] = useState<string | null>(null)
  const day = picked ?? today
  const foods = useStore((s) => s.foods)
  const goals = useStore((s) => s.goals)
  const saved = useStore((s) => s.saved)
  const [sheet, setSheet] = useState<'photo' | 'search' | 'supplement' | 'saved' | 'all' | null>(null)
  const [open, setOpen] = useState<FoodEntry | null>(null)

  const list = useMemo(() => foods.filter((f) => f.date === day), [foods, day])
  const { sum, known } = useMemo(() => total(list.map((f) => f.amounts)), [list])
  const repeats = useMemo(() => {
    const seen = new Set(list.map((f) => f.name))
    const since = addDays(day, -21)
    return foods
      .filter((f) => f.date >= since && f.source !== 'supplement')
      .reverse()
      .filter((f) => !seen.has(f.name) && seen.add(f.name))
      .slice(0, 8)
  }, [foods, list, day])
  const left = Math.round(goals.kcal - sum[KCAL]!)
  const stack = saved.filter((f) => f.supplement)
  const micros = NUTRIENTS.map((n, i) => ({ ...n, i })).filter((n) => n.dv && !n.limit && n.group !== 'macro' && known[n.i]! > 0)
  const low = micros.map((n) => ({ ...n, share: sum[n.i]! / n.dv! })).sort((a, b) => a.share - b.share)

  return (
    <Page title="Food" action={<DayNav day={day} today={today} onChange={(d) => setPicked(d === today ? null : d)} />}>
      <section aria-label="Calories and macros" className="rounded-card bg-surface p-5">
        <div className="mb-3 flex items-end justify-between gap-3">
          <p className="flex min-w-0 items-baseline gap-1.5">
            <span className="wide text-[3.25rem] leading-none font-extrabold">
              <Num value={Math.round(sum[KCAL]!)} />
            </span>
            <span className="text-sub text-ink-2">calories</span>
          </p>
          <p className="shrink-0 pb-1 text-right text-sub text-ink-2">
            {left >= 0 ? (
              <>
                <b className="font-semibold text-ink">{left.toLocaleString('en-US')}</b> left
              </>
            ) : (
              <>
                <b className="font-semibold text-ink">{(-left).toLocaleString('en-US')}</b> over
              </>
            )}
          </p>
        </div>
        <Rope value={sum[KCAL]!} goal={goals.kcal} label="Calories" />
        <div className="mt-5 grid grid-cols-3 gap-4">
          {(
            [
              ['Protein', PROTEIN, goals.protein],
              ['Carbs', CARBS, goals.carbs],
              ['Fat', FAT, goals.fat],
            ] as const
          ).map(([name, i, goal]) => (
            <div key={name}>
              <p className="text-sub font-semibold">{name}</p>
              <p className="mb-2 text-sub text-ink-2">
                <b className="text-body font-bold text-ink">
                  <Num value={Math.round(sum[i]!)} />
                </b>{' '}
                of {goal} g
              </p>
              <Rope thin value={sum[i]!} goal={goal} label={name} />
            </div>
          ))}
        </div>
      </section>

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

      <Section title="Eaten">
        {list.length ? (
          <List>
            {list.map((f) => (
              <Row
                key={f.id}
                title={f.name}
                detail={f.portion}
                trail={f.source === 'supplement' && !f.amounts[KCAL] ? undefined : calories(f.amounts)}
                chevron
                onClick={() => setOpen(f)}
              />
            ))}
          </List>
        ) : (
          <Empty icon={<UtensilsCrossed size={28} />} text="Nothing logged. Snap a photo or search, and it counts the rest." />
        )}
      </Section>

      <Section
        title="Supplements"
        action={
          <span className="flex gap-2">
            {saved.length > 0 && <TextButton onClick={() => setSheet('saved')}>Edit</TextButton>}
            <TextButton onClick={() => setSheet('supplement')}>
              <Plus size={17} aria-hidden />
              New
            </TextButton>
          </span>
        }
      >
        {stack.length ? (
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
        ) : (
          <p className="text-ink-2">Add what you take once, then it is one tap a day and counts toward your vitamins.</p>
        )}
      </Section>

      <Section title="Vitamins and minerals" action={<TextButton onClick={() => setSheet('all')}>See all</TextButton>}>
        {list.length ? (
          <div className="rounded-card bg-surface p-5">
            <p className="text-ink-2">
              <b className="font-semibold text-ink">
                {low.filter((n) => n.share >= 1).length} of {low.length}
              </b>{' '}
              reached today. Lowest so far:
            </p>
            <ul className="mt-4 space-y-3.5">
              {low.slice(0, 5).map((n) => (
                <Micro
                  key={n.key}
                  name={n.name}
                  share={n.share}
                  detail={`${show(sum[n.i]!)} of ${n.dv} ${n.unit}`}
                  gaps={list.length - known[n.i]!}
                />
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-ink-2">Log something and this shows what you are low on.</p>
        )}
      </Section>

      <PhotoSheet open={sheet === 'photo'} day={day} onClose={() => setSheet(null)} />
      <SearchSheet open={sheet === 'search'} day={day} onClose={() => setSheet(null)} />
      <CustomFoodSheet
        supplement
        open={sheet === 'supplement'}
        onClose={() => setSheet(null)}
        onSaved={(f) => {
          addSaved(day, f)
          setSheet(null)
        }}
      />
      <Sheet open={sheet === 'saved'} onClose={() => setSheet(null)} title="Saved foods" hint="Removing one keeps what you already logged.">
        <List>
          {saved.map((f) => (
            <Row
              key={f.id}
              title={f.name}
              detail={f.portion}
              trail={
                <button
                  type="button"
                  aria-label={`Remove ${f.name}`}
                  className="tap min-h-11 px-2 font-semibold text-bad"
                  onClick={() => removeSaved(f)}
                >
                  Remove
                </button>
              }
            />
          ))}
        </List>
      </Sheet>
      <Sheet
        open={sheet === 'all'}
        onClose={() => setSheet(null)}
        title="Everything you ate"
        hint="Compared with the FDA Daily Value for adults. Your own needs may differ."
      >
        {(['macro', 'vitamin', 'mineral'] as const).map((g) => (
          <div key={g} className="mb-5">
            <h3 className="mb-3 font-bold">{g === 'macro' ? 'Basics' : g === 'vitamin' ? 'Vitamins' : 'Minerals'}</h3>
            <ul className="space-y-3.5 rounded-card bg-surface p-4">
              {NUTRIENTS.map(
                (n, i) =>
                  n.group === g &&
                  i !== KCAL && (
                    <Micro
                      key={n.key}
                      name={n.name}
                      {...(n.dv && { share: sum[i]! / n.dv })}
                      detail={`${show(sum[i]!)}${n.dv ? ` of ${n.limit ? 'max ' : ''}${n.dv.toLocaleString('en-US')}` : ''} ${n.unit}`}
                      gaps={list.length - known[i]!}
                    />
                  ),
              )}
            </ul>
          </div>
        ))}
      </Sheet>
      {open && <EntrySheet entry={open} onClose={() => setOpen(null)} />}
    </Page>
  )
}

function Micro({ name, share, detail, gaps = 0 }: { name: string; share?: number; detail: string; gaps?: number }) {
  return (
    <li>
      <div className="mb-1.5 flex justify-between gap-3 text-sub">
        <span className="font-semibold">{name}</span>
        <span className="text-ink-2">{detail}</span>
      </div>
      {share !== undefined && <Rope thin value={Math.round(share * 100)} goal={100} label={`${name}, percent of daily value`} />}
      {gaps > 0 && (
        <p className="mt-1 text-foot text-ink-2">
          No data for {gaps} {gaps === 1 ? 'food' : 'foods'}
        </p>
      )}
    </li>
  )
}

function EntrySheet({ entry, onClose }: { entry: FoodEntry; onClose: () => void }) {
  const [times, setTimes] = useState(1)
  const amounts = entry.amounts.map((v) => (v === null ? null : v * times))
  const step = (n: number) => setTimes((t) => Math.min(10, Math.max(0.25, Math.round((t + n) * 4) / 4)))
  const canSave = !useStore((s) => s.saved.some((f) => f.name === entry.name))
  return (
    <Sheet
      open
      onClose={onClose}
      title={entry.name}
      hint={entry.source === 'photo' ? `${entry.portion}. Estimated from a photo.` : entry.portion}
    >
      <MacroLine amounts={amounts} />
      <div className="my-4 flex items-center justify-between rounded-card bg-surface p-2 pl-4">
        <span className="font-semibold">How much of it</span>
        <span className="flex items-center gap-1">
          <Button look="soft" aria-label="Less" onClick={() => step(-0.25)}>
            −
          </Button>
          <span aria-live="polite" className="w-16 text-center font-bold">
            {Math.round(times * 100)}%
          </span>
          <Button look="soft" aria-label="More" onClick={() => step(0.25)}>
            +
          </Button>
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <Button
          disabled={times === 1}
          onClick={() => {
            resize(entry.id, times)
            onClose()
          }}
        >
          Save change
        </Button>
        {canSave && (
          <Button
            look="soft"
            onClick={() => {
              setState((s) => ({
                saved: [...s.saved, { id: entry.id, name: entry.name, portion: entry.portion, amounts: entry.amounts, supplement: false }],
              }))
              onClose()
            }}
          >
            Save to your foods
          </Button>
        )}
        <Button
          look="danger"
          onClick={() => {
            removeFood(entry)
            onClose()
          }}
        >
          Remove
        </Button>
      </div>
    </Sheet>
  )
}
