import { FOCUS_INFO } from '../../../data/plan.ts'
import { duration, weekOf } from '../../../lib/dates.ts'
import { volume } from '../../../lib/progression.ts'
import type { Session } from '../../../lib/schema.ts'
import { useStore } from '../../../lib/store.ts'
import { musclesOf } from '../../../lib/training.ts'
import { moved } from '../../../lib/units.ts'
import { BodyMap } from '../../../ui/BodyMap.tsx'
import { Button } from '../../../ui/kit.tsx'

/** The end of a workout, before it is saved. */
export function Summary({
  session,
  onUndo,
  onSave,
  onAdd,
}: {
  session: Session
  onUndo: () => void
  onSave: () => void
  onAdd: () => void
}) {
  const pushes = useStore((s) => s.drive.tone !== 'off')
  const before = useStore((s) => s.sessions.filter((x) => weekOf(session.date).includes(x.date)).length)
  const muscles = musclesOf(session.entries.filter((e) => e.done.length).map((e) => e.exercise))
  const sets = session.entries.reduce((t, e) => t + e.done.length, 0)
  const minutes = ((session.entries.flatMap((e) => e.done).at(-1)?.at ?? session.startedAt) - session.startedAt) / 60_000
  return (
    <div className="flex min-h-0 flex-1 flex-col px-5 pb-2">
      <h1 className="wide mt-2 text-large font-extrabold">{FOCUS_INFO[session.focus].name} day, done.</h1>
      <p className="mt-1 text-ink-2">
        {sets} sets in {duration(minutes)}. {moved(volume(session))} moved.
      </p>
      {pushes && (
        <p className="mt-2 font-semibold">{before ? `That makes ${before + 1} this week.` : 'First one this week. Good start.'}</p>
      )}
      <div className="flex min-h-0 flex-1 items-center justify-center gap-4 py-4">
        <BodyMap {...muscles} side="front" className="h-full max-h-96 min-w-0 flex-1" />
        <BodyMap {...muscles} side="back" className="h-full max-h-96 min-w-0 flex-1" />
      </div>
      <Button onClick={onSave}>Save workout</Button>
      <div className="mt-1 grid grid-cols-2">
        <Button look="plain" onClick={onUndo}>
          Undo last set
        </Button>
        <Button look="plain" onClick={onAdd}>
          Add an exercise
        </Button>
      </div>
    </div>
  )
}
