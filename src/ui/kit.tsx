import NumberFlow from '@number-flow/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useId, type ComponentProps, type ReactNode } from 'react'
import { useStore } from '../lib/store.ts'
import { cn } from './cn.ts'
import { go } from './hooks.ts'

type ButtonProps = ComponentProps<'button'> & { look?: 'main' | 'soft' | 'plain' | 'danger' }
export function Button({ look = 'main', className, ...p }: ButtonProps) {
  return (
    <button
      type="button"
      {...p}
      className={cn(
        'tap inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 text-body font-semibold',
        look === 'main' && 'min-h-13 bg-rope text-on-rope',
        look === 'soft' && 'bg-sunken text-ink',
        look === 'plain' && 'text-rope-ink active:bg-sunken',
        look === 'danger' && 'text-bad active:bg-sunken',
        className,
      )}
    />
  )
}
export function IconButton({ label, className, ...p }: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      {...p}
      className={cn('tap grid size-11 shrink-0 place-items-center rounded-full bg-sunken text-ink', className)}
    />
  )
}

/** Simple mode has no app bar, so every page but Today gets a way back. `home` marks Today, `back` always shows it. */
export function Page({
  title,
  action,
  children,
  home,
  back,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
  home?: boolean
  back?: boolean
}) {
  const simple = useStore((s) => s.mode === 'simple')
  return (
    <div className="mx-auto max-w-xl px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+112px)]">
      <header className="mb-5 flex min-h-11 items-center justify-between gap-3">
        {!home && (simple || back) && (
          <IconButton label="Back to today" onClick={() => go('today')}>
            <ChevronLeft size={23} />
          </IconButton>
        )}
        <h1 tabIndex={-1} className="wide min-w-0 flex-1 text-large font-extrabold">
          {title}
        </h1>
        {action}
      </header>
      {children}
    </div>
  )
}
export function Section({
  id: anchor,
  title,
  action,
  children,
  className,
}: {
  id?: string
  title: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  const id = useId()
  return (
    <section id={anchor} aria-labelledby={id} className={cn('mt-8 scroll-mt-20', className)}>
      <div className="mb-2.5 flex min-h-8 items-center justify-between gap-3">
        <h2 id={id} className="text-title font-bold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
export function TextButton({ className, ...p }: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      {...p}
      className={cn(
        'tap -my-1.5 -mr-2 flex min-h-11 items-center gap-1 rounded-control px-2 text-sub font-semibold text-rope-ink',
        className,
      )}
    />
  )
}

/** A list with hairlines between rows. */
export function List({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn('divide-y divide-line overflow-hidden rounded-card bg-surface', className)}>{children}</ul>
}
export function Row({
  lead,
  title,
  detail,
  trail,
  onClick,
  chevron,
  label,
}: {
  lead?: ReactNode
  title: ReactNode
  detail?: ReactNode
  trail?: ReactNode
  onClick?: () => void
  chevron?: boolean
  label?: string
}) {
  const body = (
    <>
      {lead}
      <span className="min-w-0 flex-1 text-left">
        <span className="block font-semibold text-pretty">{title}</span>
        {detail && <span className="mt-0.5 block text-sub text-ink-2">{detail}</span>}
      </span>
      {trail && <span className="shrink-0 text-right text-sub text-ink-2">{trail}</span>}
      {chevron && <ChevronRight aria-hidden size={18} className="-mr-1 shrink-0 text-ink-3" />}
    </>
  )
  const cls = 'flex min-h-14 w-full items-center gap-3 px-4 py-2.5'
  return (
    <li>
      {onClick ? (
        <button type="button" aria-label={label} onClick={onClick} className={cn(cls, 'transition-colors active:bg-sunken')}>
          {body}
        </button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  )
}

export function Field({ label, hint, ...p }: ComponentProps<'input'> & { label: string; hint?: string }) {
  const id = useId()
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1.5 block text-sub font-semibold">
        {label}
      </label>
      <input
        id={id}
        autoComplete="off"
        {...p}
        className={cn('h-12 w-full min-w-0 rounded-control border border-line bg-surface px-3.5 text-ink', p.className)}
      />
      {hint && <p className="mt-1.5 text-foot text-ink-2">{hint}</p>}
    </div>
  )
}
export function Select({ label, children, ...p }: ComponentProps<'select'> & { label: string }) {
  const id = useId()
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1.5 block text-sub font-semibold">
        {label}
      </label>
      <select id={id} {...p} className="h-12 w-full rounded-control border border-line bg-surface pl-3.5 text-ink">
        {children}
      </select>
    </div>
  )
}
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="grid h-11 w-14 shrink-0 place-items-center"
    >
      <span className={cn('flex h-7 w-12 items-center rounded-full p-0.5 transition-colors', checked ? 'bg-rope' : 'bg-ink-3/45')}>
        <span
          className={cn('size-6 rounded-full bg-[#fff] shadow transition-transform duration-200 ease-out', checked && 'translate-x-5')}
        />
      </span>
    </button>
  )
}

/** Progress drawn as a rope, with tape at the goal. */
export function Rope({ value, goal, label, thin }: { value: number; goal: number; label: string; thin?: boolean }) {
  const over = value > goal && goal > 0
  const share = goal > 0 ? (over ? 1 : value / goal) : 0
  const mark = over ? Math.max(0.5, goal / value) : 1
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={Math.round(value * 10) / 10}
      aria-valuemin={0}
      aria-valuemax={Math.max(goal, Math.round(value * 10) / 10)}
      className={cn('relative', thin ? 'h-2' : 'h-3.5')}
    >
      <div className="absolute inset-0 overflow-hidden rounded-full bg-sunken">
        <div className="h-full rounded-full bg-rope transition-[width] duration-500 ease-out" style={{ width: `${share * 100}%` }} />
      </div>
      {!thin && (
        <span aria-hidden className="tape absolute -top-1 -bottom-1 w-1.5" style={{ left: `calc(${mark * 100}% - ${over ? 3 : 10}px)` }} />
      )}
    </div>
  )
}
export const Num = ({ value, digits = 0 }: { value: number; digits?: number }) => (
  <NumberFlow value={value} format={{ maximumFractionDigits: digits }} />
)

export function Empty({ icon, text, children }: { icon: ReactNode; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-surface px-6 py-8 text-center">
      <span aria-hidden className="text-ink-3">
        {icon}
      </span>
      <p className="max-w-[30ch] text-ink-2">{text}</p>
      {children}
    </div>
  )
}
export const Note = ({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'bad' }) => (
  <p
    role={tone === 'bad' ? 'alert' : undefined}
    className={cn('rounded-control px-3.5 py-3 text-sub', tone === 'bad' ? 'bg-bad/12 text-bad' : 'bg-sunken text-ink-2')}
  >
    {children}
  </p>
)
