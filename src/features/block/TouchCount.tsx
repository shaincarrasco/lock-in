import { useRef } from 'react'
import { useWakeLock } from '../../ui/hooks.ts'
import { Button } from '../../ui/kit.tsx'

/** A nose can bounce. Two touches closer than this are one push-up. */
const GAP = 600

/** Phone on the floor under the face: each time down, the nose touches the screen. Works in the dark, with no download. */
export function TouchCount({ reps, onRep, onDone }: { reps: number; onRep: () => void; onDone: () => void }) {
  useWakeLock()
  const last = useRef(0)
  const touch = () => {
    const now = Date.now()
    if (now - last.current < GAP) return
    last.current = now
    onRep()
  }
  return (
    <>
      <div className="relative my-4 flex flex-1 flex-col items-center justify-center p-6 text-center">
        <button
          type="button"
          aria-label="Count one push-up"
          onPointerDown={touch}
          // A keyboard or a screen reader clicks without touching.
          onClick={(e) => e.detail === 0 && touch()}
          className="absolute inset-0 touch-none rounded-card bg-surface active:bg-sunken"
        />
        <p aria-hidden className="wide pointer-events-none relative text-[9rem] leading-none font-extrabold tabular-nums short:text-[7rem]">
          {reps}
        </p>
        <p className="pointer-events-none relative mt-4 max-w-[26ch] text-ink-2 text-pretty">
          Lay the phone flat under your face. Touch the screen with your nose each time you go down.
        </p>
      </div>
      <span role="status" className="sr-only">
        {reps} counted
      </span>
      <Button className="min-h-15 w-full text-title" onClick={onDone}>
        Done
      </Button>
    </>
  )
}
