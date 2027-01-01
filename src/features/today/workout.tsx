import { useState } from 'react'
import { toast } from 'sonner'
import { ChevronRight, House } from 'lucide-react'
import { MUSCLE_NAMES } from '../../data/exercises.ts'
import { equipmentAt, gymById, HOMES } from '../../data/gyms.ts'
import { buildWorkout, estimateMinutes, FOCUS_INFO, shape, type Focus } from '../../data/plan.ts'
import { clock, today, type Day } from '../../lib/dates.ts'
import { useBlocking } from '../../lib/native.ts'
import type { State } from '../../lib/schema.ts'
import { updateDay, useStore } from '../../lib/store.ts'
import { nextVariant, soreClash, type TodayPlan } from '../../lib/training.ts'
import { go } from '../../ui/hooks.ts'
import { Button, List, Row } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { begin, restFor } from '../gym/actions.ts'

/** "5 PM, DePaul Loop" */
export const whenWhere = (plan: TodayPlan): string =>
  `${plan.event?.start ? `${clock(plan.event.start)}, ` : ''}${gymById(plan.gym).short}${plan.event?.optional ? ', optional' : ''}`

/** A day with no workout and no guilt. Reminders stop and nothing waits for it. */
export const takeOff = (off: boolean): void =>
  updateDay(today(), (d) => {
    const { off: _, ...rest } = d
    return off ? { ...rest, off } : rest
  })

/** The same muscles without a gym. One tap on a place starts it. */
export function AtHome({ focus, className }: { focus: Focus; className?: string }) {
  const [open, setOpen] = useState(false)
  const { sessions, checks, train } = useStore((s) => s)
  const blocking = useBlocking()
  const last = [...sessions].reverse().find((x) => HOMES.some((h) => h.id === x.gym))?.gym
  const homes = [...HOMES].sort((a, b) => Number(b.id === last) - Number(a.id === last))
  const name = FOCUS_INFO[focus].name.toLowerCase()
  const minutes = (id: string) =>
    estimateMinutes(
      shape(buildWorkout(focus, nextVariant(sessions, focus), equipmentAt(id, checks)), train.length).map((e) => ({
        ...e,
        rest: restFor(e.rest) || e.rest,
      })),
    )
  return (
    <>
      <Button look="plain" className={className} onClick={() => setOpen(true)}>
        <House size={18} aria-hidden />
        Can't make it today?
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={`${FOCUS_INFO[focus].name} at home`}
        hint="Same muscles. Pick what you have."
      >
        <List>
          {homes.map((h) => (
            <Row
              key={h.id}
              label={`Start ${name}: ${h.name}`}
              title={h.name}
              detail={h.address}
              trail={`${minutes(h.id)} min`}
              chevron
              onClick={() => begin(focus, h.id)}
            />
          ))}
        </List>
        {blocking && (
          <Button look="soft" className="mt-3 w-full" onClick={() => go('pushups')}>
            Do push-ups for minutes
          </Button>
        )}
        <Button
          look="plain"
          className="mt-2 w-full"
          onClick={() => {
            setOpen(false)
            takeOff(true)
            toast('Day off. No workout, no reminders for it.', { action: { label: 'Undo', onClick: () => takeOff(false) } })
          }}
        >
          Take today off instead
        </Button>
      </Sheet>
    </>
  )
}

/** Says so when today would train something sore, and offers the day that would not. */
export function SoreNote({ focus, gym, day, state }: { focus: Focus; gym: string; day: Day; state: State }) {
  const clash = soreClash(focus, state.days[day]?.sore ?? [], state.sessions)
  if (!clash) return null
  const names = clash.muscles.map((m) => MUSCLE_NAMES[m].toLowerCase())
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]!
  const { instead } = clash
  return (
    <div className="mt-3 rounded-control bg-sunken px-4 py-3 text-sub">
      <p>
        Sore: {list}. {instead ? 'Give them a day.' : 'Rest today, or keep it light.'}
      </p>
      {instead && (
        <button
          type="button"
          onClick={() => begin(instead, gym)}
          className="tap -mb-1.5 flex min-h-11 items-center gap-1 font-semibold text-rope-ink"
        >
          Do {FOCUS_INFO[instead].name.toLowerCase()} instead
          <ChevronRight size={17} aria-hidden />
        </button>
      )}
    </div>
  )
}
