import { BookOpen, Check, Pause, Play, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { diffDays, duration, relativeDay, splitDays, stopwatch, today as todayNow, weekOf } from '../../lib/dates.ts'
import type { State } from '../../lib/schema.ts'
import { getState, newId, setState, useStore } from '../../lib/store.ts'
import { cn } from '../../ui/cn.ts'
import { useNow, useToday } from '../../ui/hooks.ts'
import { Button, Empty, Field, IconButton, List, Page, Rope, Row, Section, Select, TextButton } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'

type Course = State['courses'][number]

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

export function StudyPage() {
  const day = useToday()
  const { courses, studied, timer, tasks } = useStore((s) => s)
  const [edit, setEdit] = useState<Course | 'new' | null>(null)
  const [adding, setAdding] = useState(false)
  const [showDone, setShowDone] = useState(false)
  const week = weekOf(day)
  const minutes = (id: string) => studied.filter((x) => x.course === id && week.includes(x.date)).reduce((t, x) => t + x.minutes, 0)
  const running = courses.find((c) => c.id === timer?.course)
  const all = courses.reduce((t, c) => t + minutes(c.id), 0)
  const open = tasks.filter((t) => !t.done).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'))
  const done = tasks.filter((t) => t.done)
  const toggle = (id: string) => setState((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) }))

  const task = (t: State['tasks'][number]) => {
    const late = !t.done && t.due !== null && t.due < day
    const course = courses.find((c) => c.id === t.course)
    return (
      <li key={t.id} className="flex items-center">
        <button
          type="button"
          role="checkbox"
          aria-checked={t.done}
          onClick={() => toggle(t.id)}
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

  return (
    <Page title="Study" action={courses.length > 0 && <span className="text-sub text-ink-2">{duration(all)} this week</span>}>
      {running && timer && <Running name={running.name} since={timer.startedAt} />}
      {courses.length ? (
        <List>
          {courses.map((c) => {
            const on = timer?.course === c.id
            return (
              <li key={c.id} className="flex items-center gap-3 py-3 pr-3 pl-4">
                <button type="button" onClick={() => setEdit(c)} className="min-w-0 flex-1 text-left">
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
      ) : (
        <Empty icon={<BookOpen size={28} />} text="Add a class, then press play when you start and pause when you stop.">
          <Button onClick={() => setEdit('new')}>Add a class</Button>
        </Empty>
      )}
      {courses.length > 0 && (
        <Button look="plain" className="mt-1" onClick={() => setEdit('new')}>
          <Plus size={18} aria-hidden />
          Add a class
        </Button>
      )}

      <Section
        title="To do"
        action={
          <TextButton onClick={() => setAdding(true)}>
            <Plus size={17} aria-hidden />
            New
          </TextButton>
        }
      >
        {open.length ? (
          <List>{open.map(task)}</List>
        ) : (
          <p className="text-ink-2">
            {done.length ? 'All done. Nice.' : 'Homework, readings, exams. Add it and forget it until it is due.'}
          </p>
        )}
        {done.length > 0 && (
          <Button look="plain" className="mt-1" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
            {showDone ? 'Hide' : 'Show'} {done.length} finished
          </Button>
        )}
        {showDone && <List className="mt-1">{done.map(task)}</List>}
      </Section>

      {edit && <CourseSheet course={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      {adding && <TaskSheet onClose={() => setAdding(false)} />}
    </Page>
  )
}

function Running({ name, since }: { name: string; since: number }) {
  const now = useNow(1000)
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

function CourseSheet({ course, onClose }: { course: Course | null; onClose: () => void }) {
  const [name, setName] = useState(course?.name ?? '')
  const [goal, setGoal] = useState(String(course?.goal ?? 6))
  const logs = useStore((s) => s.studied)
  const mine = logs
    .filter((l) => l.course === course?.id)
    .reverse()
    .slice(0, 6)
  const save = () => {
    const next = { id: course?.id ?? newId(), name: name.trim(), goal: Math.min(80, Math.max(0, Number(goal) || 0)) }
    setState((s) => ({ courses: course ? s.courses.map((c) => (c.id === course.id ? next : c)) : [...s.courses, next] }))
    onClose()
  }
  const add = (m: number) =>
    setState((s) => ({ studied: [...s.studied, { id: newId(), course: course!.id, date: todayNow(), minutes: m }] }))
  return (
    <Sheet
      open
      onClose={onClose}
      title={course ? course.name : 'New class'}
      footer={
        <Button className="w-full" disabled={!name.trim()} onClick={save}>
          Save
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        <Field
          label="Hours a week"
          type="number"
          inputMode="decimal"
          min={0}
          max={80}
          step="any"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
        />
        {course && (
          <>
            <div>
              <p className="mb-1.5 text-sub font-semibold">Add time you forgot to track</p>
              <div className="flex gap-2">
                {[15, 30, 60].map((m) => (
                  <Button key={m} look="soft" className="flex-1" onClick={() => add(m)}>
                    +{duration(m)}
                  </Button>
                ))}
              </div>
            </div>
            {mine.length > 0 && (
              <List>
                {mine.map((l) => (
                  <Row
                    key={l.id}
                    title={duration(l.minutes)}
                    detail={relativeDay(l.date)}
                    trail={
                      <button
                        type="button"
                        className="tap min-h-11 px-2 font-semibold text-bad"
                        onClick={() => setState((s) => ({ studied: s.studied.filter((x) => x.id !== l.id) }))}
                      >
                        Delete
                      </button>
                    }
                  />
                ))}
              </List>
            )}
            <Button
              look="danger"
              onClick={() => {
                setState((s) => ({
                  courses: s.courses.filter((c) => c.id !== course.id),
                  timer: s.timer?.course === course.id ? null : s.timer,
                }))
                onClose()
                toast(`Removed ${course.name}`, {
                  action: { label: 'Undo', onClick: () => setState((s) => ({ courses: [...s.courses, course] })) },
                })
              }}
            >
              Remove class
            </Button>
          </>
        )}
      </div>
    </Sheet>
  )
}

function TaskSheet({ onClose }: { onClose: () => void }) {
  const courses = useStore((s) => s.courses)
  const [title, setTitle] = useState('')
  const [course, setCourse] = useState('')
  const [due, setDue] = useState('')
  const save = () => {
    if (!title.trim()) return
    setState((s) => ({ tasks: [...s.tasks, { id: newId(), title: title.trim(), course: course || null, due: due || null, done: false }] }))
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title="New to-do">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
        className="flex flex-col gap-4"
      >
        <Field
          label="What"
          autoFocus
          value={title}
          maxLength={200}
          placeholder="Problem set 2"
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="flex gap-3">
          {courses.length > 0 && (
            <Select label="Class" value={course} onChange={(e) => setCourse(e.target.value)}>
              <option value="">None</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
          <Field label="Due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </div>
        <Button type="submit" disabled={!title.trim()}>
          Add
        </Button>
      </form>
    </Sheet>
  )
}
