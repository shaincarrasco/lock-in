import { Check, Minus, Pause, Play, X } from 'lucide-react'
import { useEffect, useState, type RefObject } from 'react'
import { frameAt, type Report } from '../../lib/form/judge.ts'
import type { Grade, Lift } from '../../lib/form/lifts.ts'
import type { Frame } from '../../lib/form/measure.ts'
import { cn } from '../../ui/cn.ts'
import { Button, Note } from '../../ui/kit.tsx'
import { drawPose } from './draw.ts'
import { PickVideo } from './PickVideo.tsx'

const MARK: Record<Grade, { icon: typeof Check; say: string; look: string }> = {
  fix: { icon: X, say: 'Fix', look: 'bg-bad/15 text-bad' },
  close: { icon: Minus, say: 'Close', look: 'bg-sunken text-ink' },
  good: { icon: Check, say: 'Good', look: 'bg-rope-soft text-rope-ink' },
}

/** One headline, then what to work on, worst first. The video plays with the joints on it. */
export function Result({
  lift,
  report,
  frames,
  video,
  canvas,
  onFile,
  onShow,
}: {
  lift: Lift
  report: Report
  frames: Frame[]
  video: RefObject<HTMLVideoElement | null>
  canvas: RefObject<HTMLCanvasElement | null>
  onFile: (f: File) => void
  onShow: (t: number) => void
}) {
  const [playing, setPlaying] = useState(false)
  const { reps, tips, note, side } = report

  useEffect(() => {
    const el = video.current
    if (!el) return
    let id = 0
    const draw = () => {
      drawPose(canvas.current, el, frameAt(frames, el.currentTime), side)
      id = requestAnimationFrame(draw)
    }
    draw()
    const sync = () => setPlaying(!el.paused)
    const kinds = ['play', 'pause', 'ended'] as const
    for (const k of kinds) el.addEventListener(k, sync)
    return () => {
      cancelAnimationFrame(id)
      for (const k of kinds) el.removeEventListener(k, sync)
    }
  }, [video, canvas, frames, side])

  const play = () => {
    const el = video.current
    if (el?.paused) void el.play().catch(() => {})
    else el?.pause()
  }
  const show = (t: number) => {
    video.current?.pause()
    onShow(t)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const fix = tips.filter((t) => t.grade === 'fix').length
  const head = tips.length
    ? fix
      ? tips[0]!.title
      : tips[0]!.grade === 'close'
        ? 'Almost there'
        : 'Looks solid'
    : reps.length
      ? `${reps.length} reps`
      : 'Could not tell'
  return (
    <>
      <div className="mt-3 flex items-center gap-2">
        <Button look="soft" onClick={play} className="shrink-0">
          {playing ? <Pause size={18} fill="currentColor" aria-hidden /> : <Play size={18} fill="currentColor" aria-hidden />}
          {playing ? 'Pause' : 'Play'}
        </Button>
        <div role="group" aria-label="Go to a rep" className="no-bar -mr-5 flex gap-2 overflow-x-auto pr-5">
          {reps.map((r, i) => (
            <Button key={r.turn} look="soft" className="shrink-0 bg-surface text-sub" onClick={() => show(r.turn)}>
              <span className="sr-only">Show </span>Rep {i + 1}
            </Button>
          ))}
        </div>
      </div>
      <h2 className="wide mt-6 text-large font-extrabold text-balance" role="status">
        {head}
      </h2>
      {tips.length > 0 && (
        <p className="mt-1.5 text-ink-2">
          {reps.length} {reps.length === 1 ? 'rep' : 'reps'}
          {fix > 1 ? `, ${fix} things to fix. Start with the first.` : fix ? ', one thing to fix.' : '.'}
        </p>
      )}
      {note && (
        <div className="mt-4">
          <Note>{note}</Note>
        </div>
      )}
      {tips.length > 0 && (
        <ul className="mt-5 divide-y divide-line rounded-card bg-surface px-4">
          {tips.map((t) => {
            const m = MARK[t.grade]
            return (
              <li key={t.id} className="flex gap-3.5 py-3.5">
                <span className={cn('mt-0.5 grid size-7 shrink-0 place-items-center rounded-full', m.look)}>
                  <m.icon size={17} strokeWidth={3} aria-hidden />
                  <span className="sr-only">{m.say}</span>
                </span>
                <div>
                  <p className="font-semibold">{t.title}</p>
                  <p className="mt-0.5 text-sub text-ink-2">{t.text}</p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <p className="mt-4 text-sub text-ink-2">
        {lift.blind} Angles from one phone can be off by 10 degrees or so. It is a second pair of eyes, not a coach. If something hurts,
        stop.
      </p>
      <div className="mt-6">
        <PickVideo label="Check another set" look="soft" onFile={onFile} />
      </div>
    </>
  )
}
