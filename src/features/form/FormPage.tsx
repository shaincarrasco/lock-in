import { ChevronLeft } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { DOWNLOAD, FormError, openVideo, track } from '../../lib/form/pose.ts'
import { judge, type Report } from '../../lib/form/judge.ts'
import { LIFTS, liftById, type Lift } from '../../lib/form/lifts.ts'
import type { Frame } from '../../lib/form/measure.ts'
import { useStore } from '../../lib/store.ts'
import { IconButton, List, Note, Row } from '../../ui/kit.tsx'
import { drawPose } from './draw.ts'
import { PickVideo } from './PickVideo.tsx'
import { Result } from './Result.tsx'

const asked = () => liftById(new URLSearchParams(location.hash.split('?')[1]).get('lift') ?? '') ?? null
/** Back to the workout if one is running, otherwise wherever this was opened from. */
const leave = () => (history.length > 1 ? history.back() : (location.hash = '/gym'))

/** Film a lift, get told what to fix. All of it happens on this phone. */
export function FormPage() {
  const [lift, setLift] = useState<Lift | null>(asked)
  const [file, setFile] = useState<File | null>(null)
  const back = () => (file ? setFile(null) : lift && !asked() ? setLift(null) : leave())
  return (
    <main
      // Keeps an update from restarting the app in the middle of a check.
      data-hold
      className="mx-auto max-w-xl px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+32px)]"
    >
      <header className="mb-5 flex min-h-11 items-center gap-3">
        <IconButton label="Back" onClick={back}>
          <ChevronLeft size={23} />
        </IconButton>
        <h1 className="wide text-large font-extrabold">{lift ? lift.name : 'Check my form'}</h1>
      </header>
      {!lift ? (
        <PickLift onPick={setLift} />
      ) : file ? (
        <Check key={file.name + file.lastModified} lift={lift} file={file} onFile={setFile} />
      ) : (
        <Film lift={lift} onFile={setFile} />
      )}
    </main>
  )
}

function PickLift({ onPick }: { onPick: (l: Lift) => void }) {
  return (
    <>
      <p className="-mt-2 mb-4 text-ink-2">Film one set and see what to fix. Pick the lift.</p>
      <List>
        {LIFTS.map((l) => (
          <Row key={l.id} title={l.name} chevron onClick={() => onPick(l)} />
        ))}
      </List>
      <p className="mt-4 text-sub text-ink-2">
        Bench press is not here because a phone loses sight of you lying down behind the bar. Machines hide too much of you too.
      </p>
    </>
  )
}

function Film({ lift, onFile }: { lift: Lift; onFile: (f: File) => void }) {
  return (
    <div className="flex min-h-[70dvh] flex-col">
      <Setup anyAngle={!!lift.anyAngle} low={lift.id === 'pushup'} />
      <h2 className="mt-6 text-title font-bold">How to film it</h2>
      <p className="mt-1.5 text-ink-2">{lift.film} Only you in the picture, up to 45 seconds.</p>
      <div className="mt-auto pt-8">
        <PickVideo label="Film or pick a video" onFile={onFile} />
        <p className="mt-3 text-center text-sub text-ink-2">
          The video stays on this phone. The first check downloads about {DOWNLOAD} MB.
        </p>
      </div>
    </div>
  )
}

/** Where to put the phone, seen from above. */
function Setup({ anyAngle, low }: { anyAngle: boolean; low: boolean }) {
  return (
    <svg
      viewBox="0 0 320 150"
      role="img"
      aria-label={anyAngle ? 'Phone a few steps away' : 'Phone a few steps to your side'}
      className="w-full rounded-card bg-surface"
    >
      <g fill="none" stroke="var(--ink-3)" strokeWidth="1.5" strokeDasharray="3 6">
        <path d="M74 75 236 32M74 75l162 43" />
      </g>
      <rect x="54" y="58" width="16" height="34" rx="4" fill="var(--rope)" />
      {low ? (
        <g fill="var(--ink-2)">
          <circle cx="236" cy="38" r="9" />
          <rect x="226" y="50" width="20" height="64" rx="10" />
        </g>
      ) : (
        <g fill="var(--ink-2)">
          <ellipse cx="236" cy="75" rx="11" ry="26" />
          <circle cx="238" cy="75" r="9" fill="var(--ink)" />
        </g>
      )}
      <text x="62" y="118" textAnchor="middle" fontSize="13" fill="var(--ink-2)">
        Phone
      </text>
      <text x="155" y="80" textAnchor="middle" fontSize="13" fill="var(--ink-2)">
        3 big steps
      </text>
      <text x="236" y="136" textAnchor="middle" fontSize="13" fill="var(--ink-2)">
        {anyAngle ? 'You' : 'You, side on'}
      </text>
    </svg>
  )
}

/** Goes through the video with the joints drawn on top, then hands over to the result. */
function Check({ lift, file, onFile }: { lift: Lift; file: File; onFile: (f: File) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [done, setDone] = useState(0)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ report: Report; frames: Frame[] } | null>(null)
  const color = useStore((s) => s.look.color)

  useEffect(() => {
    const stop = new AbortController()
    let url = ''
    const run = async () => {
      const el = video.current!
      url = await openVideo(el, file, stop.signal)
      const frames = await track(
        el,
        (share, frame) => {
          setDone(share)
          drawPose(canvas.current, el, frame, null)
        },
        stop.signal,
      )
      el.currentTime = 0
      setResult({ report: judge(frames, lift), frames })
    }
    run().catch((e: unknown) => {
      if (!stop.signal.aborted) setError(e instanceof FormError ? e.message : 'This video could not be checked. Try a shorter one.')
    })
    return () => {
      stop.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [file, lift])

  return (
    <>
      <div className="relative mx-auto w-fit overflow-hidden rounded-card bg-surface" data-color={color}>
        <video ref={video} playsInline muted preload="auto" className="block max-h-[52dvh] min-h-40 max-w-full" />
        <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
      </div>
      {error ? (
        <div className="mt-5 flex flex-col gap-3">
          <Note tone="bad">{error}</Note>
          <PickVideo label="Pick another video" onFile={onFile} />
        </div>
      ) : result ? (
        <Result
          lift={lift}
          {...result}
          video={video}
          canvas={canvas}
          onFile={onFile}
          onShow={(t) => {
            if (video.current) video.current.currentTime = t
          }}
        />
      ) : (
        <div className="mt-6" role="status">
          <p className="text-title font-bold">{done ? 'Watching your set' : 'Getting ready'}</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-sunken">
            <div className="h-full rounded-full bg-rope" style={{ width: `${Math.max(3, done * 100)}%` }} />
          </div>
          <p className="mt-3 text-sub text-ink-2">Keep the app open. This happens on your phone, not online.</p>
        </div>
      )}
    </>
  )
}
