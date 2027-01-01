import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { SPOT_NAMES, isSpot } from '../../data/recovery.ts'
import { gymById } from '../../data/gyms.ts'
import { KCAL, total } from '../../data/nutrients.ts'
import { FOCUS_INFO, FOCUS_MUSCLES } from '../../data/plan.ts'
import { duration, type Day } from '../../lib/dates.ts'
import type { Session } from '../../lib/schema.ts'
import { useStore } from '../../lib/store.ts'
import type { Part } from '../../lib/layout.ts'
import { drink, water } from '../../lib/units.ts'
import { planFor } from '../../lib/training.ts'
import { bestSide, BodyMap } from '../../ui/BodyMap.tsx'
import { go } from '../../ui/hooks.ts'
import { Sheet } from '../../ui/Sheet.tsx'
import { PastSheet } from '../gym/PastSheet.tsx'
import { NowCard } from './NowCard.tsx'
import { DayDial, Water } from './parts.tsx'

/** One big thing, then one line for each part of the day. Nothing else. */
export function Simple({ day, today }: { day: Day; today: Day }) {
  const s = useStore((x) => x)
  const [sheet, setSheet] = useState<'water' | 'sleep' | null>(null)
  const [past, setPast] = useState<Session | null>(null)
  const log = s.days[day] ?? {}
  const plan = planFor(day, s)
  const eaten = Math.round(total(s.foods.filter((f) => f.date === day).map((f) => f.amounts)).sum[KCAL]!)
  const studied = s.studied.filter((x) => x.date === day).reduce((t, x) => t + x.minutes, 0)
  const sore = log.sore?.filter(isSpot).map((x) => SPOT_NAMES[x])
  const now = day === today
  const on = (id: Part) => !s.parts.off.includes(id)

  const workout =
    s.active && now
      ? 'In progress'
      : plan.done
        ? `${FOCUS_INFO[plan.done.focus].name}, done`
        : now && plan.focus && log.off
          ? 'Day off'
          : now && plan.focus
            ? FOCUS_INFO[plan.focus].name
            : now
              ? 'Rest day'
              : 'None'
  return (
    <>
      {now ? <NowCard day={day} state={s} /> : <Past session={plan.done} />}
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {on('workout') && (
          <Line name="Workout" value={workout} onClick={now ? () => go('gym') : plan.done ? () => setPast(plan.done) : undefined} />
        )}
        {on('food') && (
          <Line
            name="Food"
            value={eaten ? `${eaten.toLocaleString('en-US')} calories` : ''}
            onClick={() => go(now ? 'food' : `food?day=${day}`)}
          />
        )}
        {on('water') && (
          <Line
            name="Water"
            value={log.water ? `${water(log.water)} of ${water(s.goals.water)} ${drink()}` : ''}
            onClick={() => setSheet('water')}
          />
        )}
        {(on('sleep') || on('weight')) && <Line name="Sleep" value={log.sleep ? `${log.sleep} h` : ''} onClick={() => setSheet('sleep')} />}
        {on('study') && s.courses.length > 0 && (
          <Line name="Study" value={studied ? duration(studied) : ''} onClick={now ? () => go('study') : undefined} />
        )}
        {on('sore') && (
          <Line
            name="Sore"
            value={sore ? sore.slice(0, 2).join(', ') + (sore.length > 2 ? ` and ${sore.length - 2} more` : '') || 'Nothing' : ''}
            onClick={now ? () => go('recover') : undefined}
          />
        )}
      </ul>
      <Sheet open={sheet === 'water'} onClose={() => setSheet(null)} title="Water">
        <Water day={day} />
      </Sheet>
      <Sheet open={sheet === 'sleep'} onClose={() => setSheet(null)} title="Sleep and weight">
        <div className="divide-y divide-line rounded-card bg-surface">
          <div className="pt-2 pb-1">
            <DayDial day={day} what="sleep" />
          </div>
          <div className="pt-2 pb-1">
            <DayDial day={day} what="weight" />
          </div>
        </div>
      </Sheet>
      {past && <PastSheet session={past} onClose={() => setPast(null)} />}
    </>
  )
}

function Line({ name, value, onClick }: { name: string; value: string; onClick?: (() => void) | undefined }) {
  const body = (
    <>
      <span className="flex-1 font-semibold">{name}</span>
      <span className="truncate text-ink-2">{value || (onClick ? 'Add' : 'Not logged')}</span>
      {onClick && <ChevronRight size={18} className="-mr-1 shrink-0 text-ink-3" aria-hidden />}
    </>
  )
  const cls = 'flex min-h-[52px] w-full items-center gap-3 text-left'
  return (
    <li>
      {onClick ? (
        <button type="button" onClick={onClick} className={`tap ${cls}`}>
          {body}
        </button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  )
}

function Past({ session }: { session: Session | null }) {
  if (!session)
    return (
      <div className="flex min-h-40 items-center">
        <h2 className="wide text-large font-extrabold text-ink-2">No workout.</h2>
      </div>
    )
  const main = new Set<string>(FOCUS_MUSCLES[session.focus])
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="wide text-[3.5rem] leading-none font-extrabold">{FOCUS_INFO[session.focus].name}</h2>
        <p className="mt-3 text-ink-2">
          {session.entries.reduce((t, e) => t + e.done.length, 0)} sets, {gymById(session.gym).short}
        </p>
      </div>
      <BodyMap main={main} also={new Set()} side={bestSide(main)} className="h-48 shrink-0" />
    </div>
  )
}
