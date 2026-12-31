import { Check, ChevronRight } from 'lucide-react'
import { gymById } from '../../data/gyms.ts'
import { useStore } from '../../lib/store.ts'
import { ACTIVITY, ageFrom, GOAL, type Targets } from '../../lib/targets.ts'
import { body, height, lb } from '../../lib/units.ts'
import { List, Row } from '../../ui/kit.tsx'
import { Shell } from './Shell.tsx'
import type { Ask, Draft } from './Question.tsx'

/** Every question at once. The way into the app is always open, answered or not. */
export function Hub({
  d,
  plan,
  set,
  onPick,
  onDone,
  onBack,
}: {
  d: Draft
  plan: Targets | null
  set: { place: boolean; days: boolean }
  onPick: (q: Ask) => void
  onDone: () => void
  onBack?: () => void
}) {
  const gym = useStore((s) => s.gym)
  const week = useStore((s) => s.week)
  const rows: [Ask, string, string | null][] = [
    ['name', 'Name', d.name || null],
    ['goal', 'Goal', GOAL.find((g) => g.value === d.goal)?.label ?? null],
    ['place', 'Where you train', set.place ? gymById(gym).short : null],
    ['days', 'Workouts a week', set.days ? String(week.filter(Boolean).length || 'None') : null],
    ['weight', 'Weight', d.weight ? `${body(d.weight)} ${lb()}` : null],
    ['height', 'Height', d.height ? height(d.height) : null],
    ['age', 'Age', d.born ? String(ageFrom(d.born)) : null],
    ['body', 'Body', d.body && (d.body === 'male' ? 'Male' : 'Female')],
    ['activity', 'How active', ACTIVITY.find((a) => a.value === d.activity)?.label ?? null],
  ]
  return (
    <Shell
      title="About you."
      text="Answer any, in any order, or none. You can add the rest later in Settings."
      next="Open the app"
      onNext={onDone}
      {...(onBack && { onBack })}
    >
      <List>
        {rows.map(([id, name, value]) => (
          <Row
            key={id}
            title={name}
            onClick={() => onPick(id)}
            trail={
              value ? (
                <span className="flex items-center gap-2 text-ink">
                  {value}
                  <Check size={18} strokeWidth={3} aria-hidden className="text-rope-ink" />
                </span>
              ) : (
                <span className="flex items-center gap-1 font-semibold text-rope-ink">
                  Add
                  <ChevronRight size={18} aria-hidden />
                </span>
              )
            }
          />
        ))}
        {plan && (
          <Row
            title="Calories a day"
            onClick={() => onPick('target')}
            trail={<b className="text-title font-bold text-ink">{plan.kcal.toLocaleString('en-US')}</b>}
            chevron
          />
        )}
      </List>
      {!plan && (
        <p className="mt-3 px-1 text-sub text-ink-2">Goal, weight, height, age, body and activity together give you a calorie goal.</p>
      )}
    </Shell>
  )
}
