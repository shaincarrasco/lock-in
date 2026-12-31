import { FOCUS_INFO } from '../../data/plan.ts'
import { clock, duration, timeOf, type Day } from '../../lib/dates.ts'
import type { DayLog, State } from '../../lib/schema.ts'
import { List, Row, Section } from '../../ui/kit.tsx'
import { change } from './log.ts'

export function DaySoFar({ day, state: s, log }: { day: Day; state: State; log: DayLog }) {
  const items = [
    ...s.sessions
      .filter((x) => x.date === day)
      .map((x) => ({
        id: x.id,
        at: x.endedAt ?? x.startedAt,
        title: `${FOCUS_INFO[x.focus].name} workout`,
        detail: duration(((x.endedAt ?? x.startedAt) - x.startedAt) / 60_000),
        note: false,
      })),
    ...(log.notes ?? []).map((n) => ({
      id: n.id,
      at: n.at,
      title: n.text,
      detail: n.minutes ? duration(n.minutes) : undefined,
      note: true,
    })),
  ].sort((a, b) => b.at - a.at)
  const study = s.studied.filter((x) => x.date === day).reduce((t, x) => t + x.minutes, 0)
  if (!items.length && !study) return null
  return (
    <Section title="Done">
      <List>
        {study > 0 && <Row title="Studied" trail={duration(study)} />}
        {items.map((i) => (
          <Row
            key={i.id}
            title={i.title}
            detail={[timeOf(i.at)].map(clock)[0]}
            trail={
              <span className="flex items-center gap-1">
                {i.detail}
                {i.note && (
                  <button
                    type="button"
                    aria-label={`Delete ${i.title}`}
                    className="tap -mr-2 min-h-11 px-2 font-semibold text-bad"
                    onClick={() => change(day, 'Deleted', (d) => ({ ...d, notes: d.notes?.filter((n) => n.id !== i.id) }))}
                  >
                    Delete
                  </button>
                )}
              </span>
            }
          />
        ))}
      </List>
    </Section>
  )
}
