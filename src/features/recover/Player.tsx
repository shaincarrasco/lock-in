import { Pause, Play, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Move } from '../../data/recovery.ts'
import { countdown } from '../../lib/dates.ts'
import { useNow } from '../../ui/hooks.ts'
import { Button, IconButton } from '../../ui/kit.tsx'
import { beep } from '../gym/beep.ts'

/** One move at a time, on a clock that moves on by itself. */
export function Player({ moves, onClose, onDone }: { moves: Move[]; onClose: () => void; onDone: () => void }) {
  const [i, setI] = useState(0)
  const [until, setUntil] = useState<number | null>(() => Date.now() + moves[0]!.seconds * 1000)
  const [held, setHeld] = useState(0)
  const now = useNow(200, until !== null)
  const move = moves[i]!
  const left = until === null ? held : Math.max(0, until - now)
  const last = i === moves.length - 1

  const next = () => {
    if (last) return onDone()
    setI(i + 1)
    setUntil(Date.now() + moves[i + 1]!.seconds * 1000)
  }
  useEffect(() => {
    if (until === null) return
    const id = setTimeout(
      () => {
        beep()
        if (i === moves.length - 1) return onDone()
        setI(i + 1)
        setUntil(Date.now() + moves[i + 1]!.seconds * 1000)
      },
      Math.max(0, until - Date.now()),
    )
    return () => clearTimeout(id)
  }, [until, i, moves, onDone])

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-[max(24px,calc(env(safe-area-inset-bottom)+12px))]">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" role="img" aria-label={`Move ${i + 1} of ${moves.length}`}>
          {moves.map((m, k) => (
            <span key={m.name} className={`h-1.5 flex-1 rounded-full ${k < i ? 'bg-rope' : k === i ? 'bg-tape' : 'bg-sunken'}`} />
          ))}
        </div>
        <IconButton label="Stop" onClick={onClose}>
          <X size={21} />
        </IconButton>
      </div>
      <div className="my-auto py-8">
        <h1 aria-live="polite" className="wide text-[2.75rem] leading-[1.05] font-extrabold">
          {move.name}
        </h1>
        <p className="mt-4 text-title text-ink-2">{move.how}</p>
        <p role="timer" className="wide mt-10 text-[5.5rem] leading-none font-extrabold">
          {countdown(left)}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button
          look="soft"
          className="min-h-15"
          onClick={() => {
            if (until === null) setUntil(Date.now() + held)
            else {
              setHeld(Math.max(0, until - Date.now()))
              setUntil(null)
            }
          }}
        >
          {until === null ? <Play size={19} fill="currentColor" aria-hidden /> : <Pause size={19} fill="currentColor" aria-hidden />}
          {until === null ? 'Go on' : 'Pause'}
        </Button>
        <Button className="min-h-15" onClick={next}>
          {last ? 'Done' : 'Next'}
        </Button>
      </div>
    </div>
  )
}
