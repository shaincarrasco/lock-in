import { ChevronLeft, ChevronRight, Dumbbell, MapPin, Plus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { gymById } from '../../data/gyms.ts'
import { eventsOn, layout } from '../../lib/calendar.ts'
import { addDays, clock, fromDay, fromMin, longDate, monthYear, shortWeekday, weekOf } from '../../lib/dates.ts'
import type { CalendarEvent } from '../../lib/schema.ts'
import { useStore } from '../../lib/store.ts'
import { cn } from '../../ui/cn.ts'
import { useNow, useStill, useToday } from '../../ui/hooks.ts'
import { Button, IconButton, Page } from '../../ui/kit.tsx'
import { ImportSheet } from '../settings/ImportSheet.tsx'
import { EventSheet } from './EventSheet.tsx'

const HOUR = 56
export function CalendarPage() {
  const today = useToday()
  // Nothing picked means today, so the page moves on at midnight.
  const [picked, setPicked] = useState<string | null>(null)
  const day = picked ?? today
  const setDay = (d: string) => setPicked(d === today ? null : d)
  const [way, setWay] = useState(1)
  const events = useStore((s) => s.events)
  const [edit, setEdit] = useState<CalendarEvent | { date: string; start: string } | null>(null)
  const [importing, setImporting] = useState(false)
  const still = useStill()
  const week = weekOf(day)
  const list = eventsOn(events, day)
  const allDay = list.filter((e) => !e.start)
  const move = (n: number) => {
    setWay(n > 0 ? 1 : -1)
    setDay(addDays(day, n))
  }
  const swipe = useRef<number | null>(null)

  return (
    <Page
      title="Calendar"
      action={
        <IconButton label="New event" className="bg-rope text-on-rope" onClick={() => setEdit({ date: day, start: '12:00' })}>
          <Plus size={24} />
        </IconButton>
      }
    >
      <div className="mb-2 flex items-center justify-between">
        <p className="text-title font-bold">{monthYear(day)}</p>
        <div className="flex items-center">
          {day !== today && (
            <button
              type="button"
              onClick={() => {
                setWay(today > day ? 1 : -1)
                setDay(today)
              }}
              className="tap min-h-11 px-3 text-sub font-semibold text-rope-ink"
            >
              Today
            </button>
          )}
          <IconButton label="Week before" className="bg-transparent" onClick={() => move(-7)}>
            <ChevronLeft size={22} />
          </IconButton>
          <IconButton label="Week after" className="bg-transparent" onClick={() => move(7)}>
            <ChevronRight size={22} />
          </IconButton>
        </div>
      </div>

      <div
        className="touch-pan-y overflow-hidden"
        onPointerDown={(e) => (swipe.current = e.clientX)}
        onPointerUp={(e) => {
          const d = e.clientX - (swipe.current ?? e.clientX)
          swipe.current = null
          if (Math.abs(d) > 60) move(d < 0 ? 7 : -7)
        }}
        onPointerCancel={() => (swipe.current = null)}
      >
        <AnimatePresence mode="popLayout" initial={false} custom={way}>
          <motion.div
            key={week[0]}
            initial={still ? false : { x: `${way * 100}%` }}
            animate={{ x: 0 }}
            exit={still ? { opacity: 0 } : { x: `${way * -100}%` }}
            transition={{ type: 'spring', stiffness: 380, damping: 40 }}
            className="grid grid-cols-7 gap-1"
          >
            {week.map((d) => {
              const kinds = [...new Set(eventsOn(events, d).map((e) => e.type))]
              const on = d === day
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDay(d)}
                  className={cn('tap relative flex h-18 flex-col items-center justify-center gap-0.5 rounded-control', on && 'bg-surface')}
                >
                  <span className="text-cap font-medium text-ink-2">{shortWeekday(d)}</span>
                  <span className={cn('text-title font-bold', d === today && 'text-rope-ink')}>{fromDay(d).getDate()}</span>
                  <span className="flex h-1.5 gap-1" aria-hidden>
                    {kinds.map((k) => (
                      <i key={k} className={cn('size-1.5 rounded-full', k === 'workout' ? 'bg-rope' : 'bg-ink-3')} />
                    ))}
                  </span>
                  <span className="sr-only">
                    {' '}
                    {monthYear(d)}
                    {kinds.length > 0 && `, has ${kinds.join(' and ')}`}
                  </span>
                  {on && <motion.span layoutId="day-tape" className="tape absolute -bottom-0.5 h-1.5 w-8" />}
                </button>
              )
            })}
          </motion.div>
        </AnimatePresence>
      </div>

      <h2 className="mt-6 mb-3 text-title font-bold">{longDate(day)}</h2>
      {allDay.map((e) => (
        <button
          key={e.id}
          type="button"
          onClick={() => setEdit(e)}
          className="tap mb-2 block min-h-11 w-full rounded-control bg-sunken px-4 py-2.5 text-left font-semibold"
        >
          {e.title}
        </button>
      ))}
      {list.some((e) => e.start) ? (
        <Timeline list={list} isToday={day === today} onOpen={setEdit} onAdd={(start) => setEdit({ date: day, start })} />
      ) : (
        <div className="rounded-card bg-surface px-5 py-7 text-center">
          <p className="text-ink-2">{events.length ? 'Nothing planned.' : 'Classes, workouts, plans. They all show up on Today.'}</p>
          {!events.length && (
            <div className="mx-auto mt-4 flex max-w-60 flex-col gap-1">
              <Button onClick={() => setEdit({ date: day, start: '12:00' })}>Add something</Button>
              <Button look="plain" onClick={() => setImporting(true)}>
                Import a schedule
              </Button>
            </div>
          )}
        </div>
      )}
      {edit && <EventSheet initial={edit} onClose={() => setEdit(null)} />}
      <ImportSheet open={importing} onClose={() => setImporting(false)} />
    </Page>
  )
}

function Timeline({
  list,
  isToday,
  onOpen,
  onAdd,
}: {
  list: CalendarEvent[]
  isToday: boolean
  onOpen: (e: CalendarEvent) => void
  onAdd: (start: string) => void
}) {
  const now = new Date(useNow(30_000, isToday))
  const placed = layout(list)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const first = Math.max(0, Math.floor(Math.min(...placed.map((p) => p.top), 8 * 60 + 59) / 60))
  const last = Math.min(24, Math.ceil(Math.max(...placed.map((p) => p.top + p.height), 18 * 60) / 60) + 1)
  const y = (m: number) => ((m - first * 60) / 60) * HOUR
  const line = useRef<HTMLDivElement>(null)
  useEffect(() => {
    line.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  return (
    <div className="relative" style={{ height: (last - first) * HOUR }}>
      {Array.from({ length: last - first }, (_, i) => first + i).map((h) => (
        <button
          key={h}
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={() => onAdd(fromMin(h * 60))}
          className="absolute inset-x-0 flex items-start border-t border-line text-left active:bg-sunken/50"
          style={{ top: y(h * 60), height: HOUR }}
        >
          <span className="-mt-2 bg-bg pr-2 text-cap text-ink-2">{clock(fromMin(h * 60))}</span>
        </button>
      ))}
      {placed.map(({ event: e, top, height, lane, lanes }) => {
        const work = e.type === 'workout'
        const place = e.gym ? gymById(e.gym).short : e.location
        const h = (height / 60) * HOUR - 3
        return (
          <button
            key={e.id}
            type="button"
            onClick={() => onOpen(e)}
            className={cn(
              'tap absolute z-10 overflow-hidden rounded-control px-3 py-2 text-left',
              work ? 'bg-rope text-on-rope' : 'bg-surface shadow-[inset_0_0_0_1px_var(--line)]',
              (e.optional || e.tentative) && work && 'bg-rope-soft text-ink',
            )}
            style={{
              top: y(top) + 1.5,
              height: h,
              left: `calc(58px + (100% - 58px) * ${lane / lanes})`,
              width: `calc((100% - 58px) / ${lanes} - ${lanes > 1 ? 4 : 0}px)`,
            }}
          >
            <span className="flex items-center gap-1.5 leading-tight font-semibold">
              {work && <Dumbbell size={16} className="shrink-0" aria-hidden />}
              <span className="truncate">
                {e.title}
                {e.optional ? ', optional' : e.tentative ? ', may move' : ''}
              </span>
            </span>
            {h > 40 && (
              <span className={cn('mt-0.5 block truncate text-sub', work && !e.optional && !e.tentative ? 'text-on-rope' : 'text-ink-2')}>
                {clock(e.start!)}
                {e.end && ` to ${clock(e.end)}`}
                {h <= 82 && place && `, ${place}`}
              </span>
            )}
            {h > 82 && place && (
              <span className={cn('flex items-center gap-1 text-sub', work && !e.optional && !e.tentative ? 'text-on-rope' : 'text-ink-2')}>
                <MapPin size={13} className="shrink-0" aria-hidden />
                <span className="truncate">{place}</span>
              </span>
            )}
          </button>
        )
      })}
      {isToday && nowMin >= first * 60 && nowMin <= last * 60 && (
        <div
          ref={line}
          aria-label={`Now, ${clock(fromMin(nowMin))}`}
          role="img"
          className="pointer-events-none absolute inset-x-0 z-20 flex scroll-mb-40 items-center"
          style={{ top: y(nowMin) }}
        >
          <span className="tape -my-1 ml-10 h-2 w-5" />
          <span className="h-0.5 flex-1 bg-tape" />
        </div>
      )}
    </div>
  )
}
