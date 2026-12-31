import { toast } from 'sonner'
import { today } from '../../lib/dates.ts'
import type { Profile, State } from '../../lib/schema.ts'
import { setState, updateDay, useStore } from '../../lib/store.ts'
import { ACTIVITY, ageFrom, feet, GOAL, lastWeight, targets, thisYear, whole } from '../../lib/targets.ts'
import { body as toBody, fromBody, lb, metric } from '../../lib/units.ts'
import { Button, Field, Note, Page, Select } from '../../ui/kit.tsx'

const HEIGHTS = Array.from({ length: 43 }, (_, i) => 48 + i)
const CM = Array.from({ length: 111 }, (_, i) => 120 + i)
const tall = (inches: number) => Math.round(metric() ? inches * 2.54 : inches)
const start = (): Profile => ({ name: '', born: null, height: null, activity: null, goal: null })

/** Every stat from the walk-through on one page. Each one saves as you change it. */
export function YouPage() {
  const s = useStore((x) => x)
  const p = s.profile ?? start()
  const weight = lastWeight(s.days)
  const save = (change: Partial<Profile>) => setState((x) => ({ profile: { ...(x.profile ?? start()), ...change } }))
  const number = (min: number, max: number, use: (n: number) => void) => (e: { target: HTMLInputElement }) => {
    const n = Number(e.target.value)
    if (n >= min && n <= max) use(n)
    else e.target.value = e.target.defaultValue
  }
  const full = whole(p)
  const plan = weight && full ? targets(full, s.body, weight) : null
  const same = plan && (['kcal', 'protein', 'carbs', 'fat'] as const).every((k) => s.goals[k] === plan[k])
  const apply = () => {
    if (!plan) return
    const before = s.goals
    const { kcal, protein, carbs, fat } = plan
    setState((x) => ({ goals: { ...x.goals, kcal, protein, carbs, fat } }))
    toast('Goals updated', { action: { label: 'Undo', onClick: () => setState(() => ({ goals: before })) } })
  }
  return (
    <Page title="You" back>
      <div className="flex flex-col gap-4">
        <Field
          label="Name"
          maxLength={40}
          autoComplete="given-name"
          defaultValue={p.name}
          onBlur={(e) => save({ name: e.target.value.trim() })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            key={`w${weight}${lb()}`}
            label={`Weight (${lb()})`}
            type="number"
            inputMode="decimal"
            step="any"
            defaultValue={weight && toBody(weight)}
            onBlur={number(metric() ? 23 : 50, metric() ? 450 : 1000, (n) => {
              if (!weight || n !== toBody(weight)) updateDay(today(), (d) => ({ ...d, weight: fromBody(n) }))
            })}
          />
          <Select
            label="Height"
            value={p.height ? tall(p.height) : ''}
            onChange={(e) => save({ height: metric() ? Number(e.target.value) / 2.54 : Number(e.target.value) })}
          >
            {!p.height && <option value="">Add</option>}
            {(metric() ? CM : HEIGHTS).map((h) => (
              <option key={h} value={h}>
                {metric() ? `${h} cm` : feet(h)}
              </option>
            ))}
          </Select>
          <Field
            key={`a${p.born}`}
            label="Age"
            type="number"
            inputMode="numeric"
            defaultValue={p.born ? ageFrom(p.born) : ''}
            onBlur={number(13, 110, (n) => save({ born: thisYear() - Math.round(n) }))}
          />
          <Select label="Body" value={s.body} onChange={(e) => setState(() => ({ body: e.target.value as State['body'] }))}>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </Select>
        </div>
        <Select label="How active" value={p.activity ?? ''} onChange={(e) => save({ activity: e.target.value as Profile['activity'] })}>
          {!p.activity && <option value="">Add</option>}
          {ACTIVITY.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </Select>
        <Select label="Goal" value={p.goal ?? ''} onChange={(e) => save({ goal: e.target.value as Profile['goal'] })}>
          {!p.goal && <option value="">Add</option>}
          {GOAL.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </Select>
      </div>
      <section aria-label="Calories" className="mt-9">
        <p>
          <span className="wide text-hero font-extrabold">{(same || !plan ? s.goals : plan).kcal.toLocaleString()}</span>{' '}
          <span className="text-title text-ink-2">calories</span>
        </p>
        <p className="mt-2 text-ink-2">
          {!plan
            ? 'Your goal now. Fill in the rest above to work out your own.'
            : same
              ? 'Your goal each day, worked out from the numbers above.'
              : `Worked out from the numbers above. Your goal now is ${s.goals.kcal.toLocaleString()}.`}
        </p>
        {plan?.note && (
          <div className="mt-4">
            <Note>{plan.note}</Note>
          </div>
        )}
        {plan && !same && (
          <Button className="mt-5 w-full" onClick={apply}>
            Use {plan.kcal.toLocaleString()} calories
          </Button>
        )}
        <p className="mt-5 text-sub text-ink-2">
          An estimate from the Mifflin-St Jeor equation, not medical advice. Change any goal by hand in Settings.
        </p>
      </section>
    </Page>
  )
}
