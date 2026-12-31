import { Button } from '../../ui/kit.tsx'
import { LockMark } from '../../ui/LockMark.tsx'

/** The first screen anyone sees. Both ways in are right here. */
export function Cover({ onJoin, onLogin, onSkip }: { onJoin: () => void; onLogin: () => void; onSkip: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+12px)]">
      <div className="flex flex-1 flex-col items-center justify-center">
        <LockMark className="h-60 short:h-44" />
        <h1 className="wide mt-7 text-[4.5rem] leading-none font-extrabold short:mt-5">Lock</h1>
        <p className="mt-4 max-w-[26ch] text-center text-title text-ink-2">Gym, food, study and your whole day in one place.</p>
      </div>
      <Button className="min-h-15 w-full text-title" onClick={onJoin}>
        Sign up with my number
      </Button>
      <Button look="soft" className="mt-2.5 min-h-15 w-full text-title" onClick={onLogin}>
        Log in
      </Button>
      <Button look="plain" className="mt-1 w-full text-ink-2" onClick={onSkip}>
        Use it without an account
      </Button>
    </div>
  )
}
