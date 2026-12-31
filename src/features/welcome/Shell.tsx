import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../ui/cn.ts'
import { Button, IconButton } from '../../ui/kit.tsx'

/** One question on one screen, with the answer and the way on within reach of a thumb. */
export function Shell({
  title,
  text,
  children,
  next = 'Next',
  busy,
  ready = true,
  onNext,
  onBack,
  onSkip,
  skip = 'Skip',
}: {
  title: string
  text?: ReactNode
  children?: ReactNode
  next?: string | null
  busy?: boolean
  ready?: boolean
  onNext?: () => void
  onBack?: () => void
  onSkip?: () => void
  skip?: string
}) {
  return (
    <form
      noValidate
      data-hold
      onSubmit={(e) => {
        e.preventDefault()
        if (ready && !busy) onNext?.()
      }}
      className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[calc(env(safe-area-inset-top)+20px)]"
    >
      <div className="flex h-11 items-center justify-between">
        {onBack ? (
          <IconButton label="Back" onClick={onBack}>
            <ChevronLeft size={23} />
          </IconButton>
        ) : (
          <span />
        )}
        {onSkip && (
          <Button look="plain" className="-mr-3 text-ink-2" onClick={onSkip}>
            {skip}
          </Button>
        )}
      </div>
      <h1 className="wide mt-6 text-large font-extrabold text-balance short:mt-3">{title}</h1>
      {text && <p className="mt-2.5 max-w-[36ch] text-ink-2">{text}</p>}
      <div className={cn('mt-auto pt-8', !next && 'pb-[calc(env(safe-area-inset-bottom)+20px)]')}>{children}</div>
      {next && (
        <div className="sticky bottom-0 -mx-5 mt-6 bg-bg px-5 pt-2 pb-[calc(env(safe-area-inset-bottom)+20px)]">
          <Button type="submit" disabled={!ready || busy} className="min-h-15 w-full text-title disabled:bg-sunken disabled:text-ink-2">
            {busy ? 'One moment' : next}
          </Button>
        </div>
      )}
    </form>
  )
}

/** Big choices, one tap each. */
export function Choices<T extends string>({
  label,
  options,
  value,
  onPick,
}: {
  label: string
  options: readonly { value: T; label: string; detail?: string }[]
  value: T | null
  onPick: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onPick(o.value)}
          className={cn(
            'tap flex min-h-18 w-full flex-col justify-center rounded-card px-5 py-3 text-left',
            o.value === value ? 'bg-rope text-on-rope' : 'bg-surface',
          )}
        >
          <span className="text-title font-bold">{o.label}</span>
          {o.detail && <span className={cn('mt-0.5 text-sub', o.value !== value && 'text-ink-2')}>{o.detail}</span>}
        </button>
      ))}
    </div>
  )
}
