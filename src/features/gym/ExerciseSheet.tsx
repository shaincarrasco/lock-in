import { exerciseById, MUSCLE_NAMES } from '../../data/exercises.ts'
import { shortDate } from '../../lib/dates.ts'
import { historyFor, oneRepMax } from '../../lib/progression.ts'
import { useStore } from '../../lib/store.ts'
import { musclesOf } from '../../lib/training.ts'
import { BodyMap } from '../../ui/BodyMap.tsx'
import { List, Row } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { loadText, setsText } from './format.ts'

export function ExerciseSheet({ id, gym, onClose }: { id: string | null; gym: string; onClose: () => void }) {
  return id ? <Body key={id} id={id} gym={gym} onClose={onClose} /> : null
}
function Body({ id, gym, onClose }: { id: string; gym: string; onClose: () => void }) {
  const sessions = useStore((s) => s.sessions)
  const ex = exerciseById(id)
  const history = historyFor(sessions, id, gym)
  const muscles = musclesOf([id])
  const name = (m: string) => MUSCLE_NAMES[m as keyof typeof MUSCLE_NAMES]
  const best = history
    .slice(0, 12)
    .reverse()
    .map((h) => Math.max(...h.sets.map((s) => (ex.load === 'added' && !s.weight ? s.reps : oneRepMax(s.weight, s.reps)))))
  return (
    <Sheet open onClose={onClose} title={ex.name} hint={ex.cue}>
      <div className="flex h-60 justify-center gap-6 rounded-card bg-surface py-4">
        <BodyMap {...muscles} side="front" className="h-full" />
        <BodyMap {...muscles} side="back" className="h-full" />
      </div>
      <p className="mt-3 text-sub text-ink-2">
        <b className="font-semibold text-ink">{ex.main.map(name).join(', ')}</b>
        {ex.also.length > 0 && <>, with help from {ex.also.map((m) => name(m).toLowerCase()).join(', ')}</>}.
      </p>
      {best.length > 1 && <Trend values={best} />}
      {history.length > 0 ? (
        <>
          <h3 className="mt-6 mb-2 font-bold">History</h3>
          <List>
            {history.slice(0, 8).map((h) => (
              <Row
                key={h.date + h.sets[0]!.at}
                title={shortDate(h.date)}
                detail={`${setsText(h.sets)} reps`}
                trail={loadText(ex, Math.max(...h.sets.map((s) => s.weight)))}
              />
            ))}
          </List>
        </>
      ) : (
        <p className="mt-4 text-sub text-ink-2">Your sets will show up here after the first workout.</p>
      )}
    </Sheet>
  )
}
function Trend({ values }: { values: number[] }) {
  const lo = Math.min(...values),
    hi = Math.max(...values)
  const at = (v: number, i: number) => [4 + (i / (values.length - 1)) * 292, hi === lo ? 30 : 54 - ((v - lo) / (hi - lo)) * 46] as const
  const [ex, ey] = at(values.at(-1)!, values.length - 1)
  const diff = Math.round(values.at(-1)! - values[0]!)
  return (
    <figure className="mt-5">
      <figcaption className="mb-2 flex justify-between text-sub">
        <span className="font-semibold">Estimated best single</span>
        <span className="text-ink-2">{diff === 0 ? 'Steady' : `${diff > 0 ? '+' : ''}${diff} since the first shown`}</span>
      </figcaption>
      <svg
        viewBox="0 0 300 60"
        className="w-full overflow-visible"
        role="img"
        aria-label={`From ${Math.round(values[0]!)} to ${Math.round(values.at(-1)!)}`}
      >
        <polyline
          points={values.map((v, i) => at(v, i).join()).join(' ')}
          fill="none"
          stroke="var(--rope)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle cx={ex} cy={ey} r="4.5" fill="var(--rope)" />
      </svg>
    </figure>
  )
}
