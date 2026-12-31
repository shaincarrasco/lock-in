import type { About } from '../../data/push.ts'
import type { Day } from '../../lib/dates.ts'
import { push } from '../../lib/push.ts'
import { useStore } from '../../lib/store.ts'
import { cn } from '../../ui/cn.ts'

/** One line that pushes. Nothing at all when it is turned off. */
export function Push({ day, about, className }: { day: Day; about: About; className?: string }) {
  const line = useStore((s) => push(s, day, about))
  return line && <p className={cn('text-ink text-pretty', className)}>{line}</p>
}
