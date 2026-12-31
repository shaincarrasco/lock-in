/*
 * Segmented control based on the one in componentry.dev (MIT, © 2026 Harsh Jadhav),
 * after designs.here. The raised pill slides to the choice you tap.
 */
import { motion } from 'motion/react'
import { useId } from 'react'
import { cn } from './cn.ts'

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  const id = useId()
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-control bg-sunken p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'relative h-10 flex-1 rounded-[9px] text-sub font-semibold transition-colors',
            o.value === value ? 'text-ink' : 'text-ink-2',
          )}
        >
          {o.value === value && (
            <motion.span
              layoutId={id}
              transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              className="absolute inset-0 rounded-[9px] bg-surface [[data-theme=dark]_&]:bg-[#4a565e] shadow-[0_1px_2px_rgb(0_0_0/0.14)]"
            />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  )
}
