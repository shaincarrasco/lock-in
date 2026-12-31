import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, relativeDay, type Day } from '../lib/dates.ts'
import { IconButton } from './kit.tsx'

export function DayNav({ day, today, onChange }: { day: Day; today: Day; onChange: (d: Day) => void }) {
  return (
    <div className="flex items-center gap-1">
      <IconButton label="Day before" className="bg-transparent" onClick={() => onChange(addDays(day, -1))}>
        <ChevronLeft size={22} />
      </IconButton>
      <button
        type="button"
        onClick={() => onChange(today)}
        className="tap min-h-11 min-w-20 rounded-control text-sub font-semibold"
        aria-live="polite"
      >
        {relativeDay(day, today)}
      </button>
      <IconButton label="Day after" className="bg-transparent" disabled={day >= today} onClick={() => onChange(addDays(day, 1))}>
        <ChevronRight size={22} />
      </IconButton>
    </div>
  )
}
