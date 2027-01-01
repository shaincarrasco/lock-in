import { useEffect, useRef, useState } from 'react'
import { count, START } from '../../lib/form/count.ts'
import { FormError, getPose, look } from '../../lib/form/pose.ts'
import { useStore } from '../../lib/store.ts'
import { useWakeLock } from '../../ui/hooks.ts'
import { Button, Note } from '../../ui/kit.tsx'
import { drawPose } from '../form/draw.ts'

const why = (e: unknown): string => {
  if (e instanceof FormError) return e.message
  const name = e instanceof Error ? e.name : ''
  if (name === 'NotAllowedError') return 'Lock may not use the camera. Allow it in your phone settings, or count by touch.'
  return 'The camera did not start. Close other apps that use it, or count by touch.'
}

/** Watches from the side and counts. Every picture is looked at once, on this phone, and then gone. */
export function CameraCount(p: { reps: number; onRep: () => void; onDone: () => void; onTouch: () => void }) {
  useWakeLock()
  const { onRep } = p
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<'loading' | 'find' | 'go'>('loading')
  const [error, setError] = useState('')
  const color = useStore((s) => s.look.color)

  useEffect(() => {
    let on = true
    let stream: MediaStream | null = null
    const run = async () => {
      const el = video.current!
      if (!navigator.mediaDevices) throw new Error('no camera')
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      })
      if (!on) return stream.getTracks().forEach((t) => t.stop())
      el.srcObject = stream
      await el.play()
      const pose = await getPose()
      let c = START
      while (on) {
        if (stream.getVideoTracks()[0]?.readyState !== 'live') throw new Error('camera stopped')
        const frame = el.readyState >= 2 && el.videoWidth ? look(pose, el) : null
        const next = count(c, frame)
        if (next.reps > c.reps) onRep()
        c = next
        drawPose(canvas.current, el, frame, frame && c.ready ? c.side : null)
        setState(c.ready || c.reps ? 'go' : 'find')
        // Lets the screen draw, and leaves the phone some air.
        await new Promise((r) => setTimeout(r, 30))
      }
    }
    run().catch((e: unknown) => {
      if (on) setError(why(e))
      stream?.getTracks().forEach((t) => t.stop())
    })
    return () => {
      on = false
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [onRep])

  return (
    <>
      <div
        className="relative my-4 flex min-h-48 flex-1 items-center justify-center overflow-hidden rounded-card bg-surface"
        data-color={color}
      >
        {/* Mirrored, the way people know themselves from a mirror. */}
        <div className="relative w-fit -scale-x-100">
          <video
            ref={video}
            playsInline
            muted
            aria-label="You, from the camera"
            className="block max-h-[44dvh] max-w-full short:max-h-[36dvh]"
          />
          <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
        </div>
      </div>
      {error ? (
        <>
          <Note tone="bad">{error}</Note>
          <Button className="mt-3 min-h-13 w-full" onClick={p.onTouch}>
            Count by touch
          </Button>
        </>
      ) : (
        <>
          <p role="status" className="text-center">
            <span className="wide block text-[9rem] leading-none font-extrabold tabular-nums short:text-[6rem]">{p.reps}</span>
            <span className="mt-2 block text-ink-2 text-pretty">
              {state === 'loading'
                ? 'Getting ready. Lean the phone on something on the floor, 3 big steps to your side.'
                : state === 'find'
                  ? 'Get into a push-up, side on, head to hips in the picture.'
                  : 'Arms straight at the top, or it does not count.'}
            </span>
          </p>
          <Button className="mt-5 min-h-15 w-full text-title" onClick={p.onDone}>
            Done
          </Button>
        </>
      )}
    </>
  )
}
