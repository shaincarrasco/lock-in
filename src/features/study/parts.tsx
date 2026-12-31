import { Check, Pause, Play } from 'lucide-react'
import { toast } from 'sonner'
import { diffDays, duration, relativeDay, splitDays, stopwatch, weekOf } from '../../lib/dates.ts'
import type { State } from '../../lib/schema.ts'
import { getState, newId, setState, useStore } from '../../lib/store.ts'
import { cn } from '../../ui/cn.ts'
import { useNow, useToday } from '../../ui/hooks.ts'
import { IconButton, List, Rope } from '../../ui/kit.tsx'

export function stopTimer(): void {
  const t = getState().timer
  if (!t) return
  const minutes = Math.min(1440, Math.round((Date.now() - t.startedAt) / 60_000))
  const parts = splitDays(t.startedAt, minutes).map((p) => ({ id: newId(), course: t.course, ...p }))
  setState((s) => ({ timer: null, studied: [...s.studied, ...parts] }))
  toast(minutes > 0 ? `Logged ${duration(minutes)}` : 'Under a minute, so nothing was logged')
}
const startTimer = (course: string) => {
  if (getState().timer) stopTimer()
  setState(() => ({ timer: { course, startedAt: Date.now() } }))
}
/** Tasks due within two days, or late. */
export const dueSoon = (tasks: State['tasks'], day: string): number =>
  tasks.filter((t) => !t.done && t.due && diffDays(day, t.due) <= 2).length

/** The class being studied right now, with its clock. Nothing when the timer is off. */
export function Running() {
  const timer = useStore((s) => s.timer)
  const name = useStore((s) => s.courses.find((c) => c.id === s.timer?.course)?.name)
  const now = useNow(1000, !!timer)
  if (!timer || !name) return null
  const since = timer.startedAt
  return (
    <section aria-label="Study timer" className="mb-3 rounded-card bg-rope p-5 text-on-rope">
      <p className="truncate font-semibold">{name}</p>
      <div className="mt-1 flex items-end justify-between gap-3">
        <p role="timer" className="wide text-[3.25rem] leading-none font-extrabold">
          {stopwatch(now - since)}
        </p>
        <button
          type="button"
          onClick={stopTimer}
          className="tap flex min-h-12 items-center gap-2 rounded-control bg-on-rope px-5 font-semibold text-[#1f5bb5]"
        >
          <Pause size={18} fill="currentColor" aria-hidden />
          Stop
        </button>
      </div>
      {now - since > 4 * 3_600_000 && (
        <p className="mt-3 text-sub">Still going after four hours. Stop it if you forgot, then fix the time in the class.</p>
      )}
    </section>
  )
}

/** Every class with this week's hours and a play button. */
export function Courses({ onEdit }: { onEdit: (c: State['courses'][number]) => void }) {
  const day = useToday()
  const { courses, studied, timer } = useStore((s) => s)
  const week = weekOf(day)
  const minutes = (id: string) => studied.filter((x) => x.course === id && week.includes(x.date)).reduce((t, x) => t + x.minutes, 0)
  return (
    <List>
      {courses.map((c) => {
        const on = timer?.course === c.id
        return (
          <li key={c.id} className="flex items-center gap-3 py-3 pr-3 pl-4">
            <button type="button" onClick={() => onEdit(c)} className="min-w-0 flex-1 text-left">
              <span className="block truncate font-semibold">{c.name}</span>
              <span className="mt-0.5 mb-2 block text-sub text-ink-2">
                {duration(minutes(c.id))} of {c.goal} h<span className="sr-only">. Edit</span>
              </span>
              <Rope thin value={minutes(c.id) / 60} goal={c.goal} label={`Hours on ${c.name}`} />
            </button>
            <IconButton
              label={on ? `Stop studying ${c.name}` : `Study ${c.name}`}
              className={cn('size-13', on ? 'bg-rope text-on-rope' : 'text-rope-ink')}
              onClick={() => (on ? stopTimer() : startTimer(c.id))}
            >
              {on ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" className="translate-x-px" />}
            </IconButton>
          </li>
        )
      })}
    </List>
  )
}

const setDone = (id: string, done: boolean) => setState((s) => ({ tasks: s.tasks.map((x) => (x.id === id ? { ...x, done } : x)) }))
const tick = (t: State['tasks'][number]) => {
  setDone(t.id, !t.done)
  if (!t.done) toast(`Done: ${t.title}`, { action: { label: 'Undo', onClick: () => setDone(t.id, false) } })
}
export function Task({ task: t }: { task: State['tasks'][number] }) {
  const day = useToday()
  const courses = useStore((s) => s.courses)
  const late = !t.done && t.due !== null && t.due < day
  const course = courses.find((c) => c.id === t.course)
  return (
    <li className="flex items-center">
      <button
        type="button"
        role="checkbox"
        aria-checked={t.done}
        onClick={() => tick(t)}
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-sunken"
      >
        <span
          className={cn(
            'grid size-6 shrink-0 place-items-center rounded-full border-2',
            t.done ? 'border-rope bg-rope text-on-rope' : 'border-ink-3',
          )}
        >
          {t.done && <Check size={15} strokeWidth={3.5} aria-hidden />}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block font-semibold', t.done && 'text-ink-2 line-through')}>{t.title}</span>
          {course && <span className="block truncate text-sub text-ink-2">{course.name}</span>}
        </span>
        {t.due && (
          <span className={cn('shrink-0 text-sub', late ? 'font-semibold text-bad' : 'text-ink-2')}>
            {late ? `Late, ${relativeDay(t.due, day).toLowerCase()}` : relativeDay(t.due, day)}
          </span>
        )}
      </button>
      {t.done && (
        <button
          type="button"
          onClick={() => setState((s) => ({ tasks: s.tasks.filter((x) => x.id !== t.id) }))}
          className="tap mr-2 min-h-11 px-2 text-sub font-semibold text-bad"
        >
          Delete
        </button>
      )}
    </li>
  )
}
