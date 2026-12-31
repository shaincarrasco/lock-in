import { Play } from 'lucide-react'
import { useState } from 'react'
import { isJoint, isSpot, routineFor, routineMinutes, SPOT_NAMES, type Spot } from '../../data/recovery.ts'
import { updateDay, useStore } from '../../lib/store.ts'
import { useToday } from '../../ui/hooks.ts'
import { Button, List, Page, Row, Section } from '../../ui/kit.tsx'
import { TapBody } from '../../ui/TapBody.tsx'
import { armBeep } from '../gym/beep.ts'
import { Player } from './Player.tsx'

/** Tap what hurts, get a few easy moves for it. */
export function RecoverPage() {
  const day = useToday()
  const log = useStore((s) => s.days[day])
  const [playing, setPlaying] = useState(false)
  const sore = (log?.sore ?? []).filter(isSpot)
  const moves = routineFor(sore)
  const joints = sore.filter(isJoint)
  const toggle = (spot: Spot) =>
    updateDay(day, (d) => ({
      ...d,
      sore: d.sore?.includes(spot) ? d.sore.filter((x) => x !== spot) : [...(d.sore ?? []), spot],
      recovered: undefined,
    }))

  if (playing && moves.length)
    return (
      <Player
        moves={moves}
        onClose={() => setPlaying(false)}
        onDone={() => {
          updateDay(day, (d) => ({ ...d, recovered: true }))
          setPlaying(false)
        }}
      />
    )
  return (
    <Page title="What's sore?" back>
      <p aria-live="polite" className="-mt-3 mb-4 min-h-11 text-ink-2">
        {sore.length ? sore.map((s) => SPOT_NAMES[s]).join(', ') : log?.sore ? 'Nothing. Good.' : 'Tap where it hurts.'}
      </p>
      <div className="flex justify-center gap-3">
        <TapBody side="front" on={sore} onTap={toggle} className="h-[46dvh] max-h-[430px] min-h-72 min-w-0 flex-1" />
        <TapBody side="back" on={sore} onTap={toggle} className="h-[46dvh] max-h-[430px] min-h-72 min-w-0 flex-1" />
      </div>

      {moves.length > 0 && (
        <Button
          className="mt-6 min-h-15 w-full text-title"
          onClick={() => {
            armBeep()
            setPlaying(true)
          }}
        >
          <Play size={20} fill="currentColor" aria-hidden />
          {log?.recovered ? 'Do it again' : 'Loosen up'}, {routineMinutes(moves)} min
        </Button>
      )}
      {!log?.sore && (
        <Button look="soft" className="mt-6 min-h-15 w-full" onClick={() => updateDay(day, (d) => ({ ...d, sore: [] }))}>
          Nothing is sore
        </Button>
      )}
      {joints.length > 0 && (
        <p className="mt-4 rounded-control bg-sunken px-4 py-3 text-sub">
          {joints.map((j) => SPOT_NAMES[j]).join(', ')}: that is a joint, not a tired muscle. Leave out what hurts it. If it swells, gives
          way or is still there in a week, have someone look at it.
        </p>
      )}

      {moves.length > 0 && (
        <Section title="The moves">
          <List>
            {moves.map((m) => (
              <Row key={m.name} title={m.name} detail={m.how} trail={`${m.seconds} s`} />
            ))}
          </List>
        </Section>
      )}
      {sore.length > 0 && (
        <details className="mt-6 text-sub text-ink-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-rope-ink">When it is more than soreness</summary>
          <p>
            Normal soreness peaks after a day or two and is mostly gone in five. See a doctor for sharp pain, real swelling, or soreness
            that lasts over a week. Go right away for dark urine with severe pain or weakness.
          </p>
          <p className="mt-2">
            Massage and easy movement help sore muscles most in studies. Stretching did not, so it is not here. These moves are a gentle
            routine, not medical advice.
          </p>
        </details>
      )}
    </Page>
  )
}
