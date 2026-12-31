import { Check, ChevronRight } from 'lucide-react'
import { ACTIVITY, ageFrom, GOAL, type Targets } from '../../lib/targets.ts'
import { body, height, lb } from '../../lib/units.ts'
import { List, Row } from '../../ui/kit.tsx'
import { Shell } from './Shell.tsx'
import type { Ask, Draft } from './Question.tsx'

/** Every question at once. The way into the app is always open, answered or not. */
export function Hub({
  d,
  plan,
  onPick,
  onDone,
  onBack,
}: {
  d: Draft
  plan: Targets | null
  onPick: (q: Ask) => void
  onDone: () => void
  onBack?: () => void
}) {
  const rows: [Ask, string, string | null][] = [
    ['name', 'Name', d.name || null],
    ['goal', 'Goal', GOAL.find((g) => g.value === d.goal)?.label ?? null],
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
      {!plan && <p className="mt-3 px-1 text-sub text-ink-2">Fill in everything but your name and it works out your calories.</p>}
    </Shell>
  )
}
