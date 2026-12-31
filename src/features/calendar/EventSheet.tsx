import { useState } from 'react'
import { toast } from 'sonner'
import { allGyms } from '../../data/gyms.ts'
import { FOCUS_INFO, FOCUSES, type Focus } from '../../data/plan.ts'
import { editEvent, removeEvent, repeatWeekly, type Scope } from '../../lib/calendar.ts'
import { addDays, fromMin, toMin } from '../../lib/dates.ts'
import type { CalendarEvent } from '../../lib/schema.ts'
import { getState, newId, setState, useStore } from '../../lib/store.ts'
import { undoEvents } from '../../lib/undo.ts'
import { Button, Field, Note, Select } from '../../ui/kit.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { begin } from '../gym/actions.ts'

type Draft = { date: string; start: string }

export function EventSheet({ initial, onClose }: { initial: CalendarEvent | Draft; onClose: () => void }) {
  const old = 'id' in initial ? initial : null
  const gym = useStore((s) => s.gym)
  const [type, setType] = useState<CalendarEvent['type']>(old?.type ?? 'event')
  const [title, setTitle] = useState(old?.title ?? '')
  const [date, setDate] = useState(initial.date)
  const [start, setStart] = useState(initial.start ?? '')
  const [end, setEnd] = useState(old ? (old.end ?? '') : fromMin(Math.min(1439, toMin(initial.start ?? '12:00') + 60)))
  const [location, setLocation] = useState(old?.location ?? '')
  const [focus, setFocus] = useState<Focus>(old?.focus ?? 'push')
  const [where, setWhere] = useState(old?.gym ?? gym)
  const [until, setUntil] = useState('')
  const [scope, setScope] = useState<Scope>('one')
  const [sure, setSure] = useState(false)

  const workout = type === 'workout'
  const problem = !date
    ? 'Pick a day.'
    : !workout && !title.trim()
      ? 'Give it a name.'
      : start && end && end <= start
        ? 'It has to end after it starts.'
        : until && until < date
          ? 'The last week is before the first day.'
          : ''
  const change = (): Omit<CalendarEvent, 'id' | 'series'> => ({
    type,
    date,
    start: start || null,
    end: start ? end || null : null,
    title: workout ? FOCUS_INFO[focus].name : title.trim(),
    location: workout ? '' : location.trim(),
    focus: workout ? focus : undefined,
    gym: workout ? where : undefined,
    optional: workout ? old?.optional : undefined,
    tentative: undefined,
  })
  const undoable = (message: string, next: CalendarEvent[]) => {
    const before = getState().events
    setState(() => ({ events: next }))
    toast(message, { action: { label: 'Undo', onClick: () => setState((s) => ({ events: undoEvents(before, next, s.events) })) } })
    onClose()
  }
  const save = () => {
    const events = getState().events
    if (old) undoable('Saved', editEvent(events, old, change(), scope))
    else undoable('Added', [...events, ...(until ? repeatWeekly(change(), until, newId) : [{ ...change(), id: newId() }])])
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={old ? old.title : 'New event'}
      footer={
        <Button className="w-full" disabled={!!problem} onClick={save}>
          {old ? 'Save' : 'Add to calendar'}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {old?.type === 'workout' && old.focus && (
          <Button look="soft" onClick={() => begin(old.focus!, old.gym ?? gym)}>
            Start this workout now
          </Button>
        )}
        {!old && (
          <Segmented
            label="Kind"
            value={type}
            onChange={setType}
            options={[
              { value: 'event', label: 'Event' },
              { value: 'workout', label: 'Workout' },
              { value: 'class', label: 'Class' },
            ]}
          />
        )}
        {workout ? (
          <>
            <Segmented
              label="Workout"
              value={focus}
              onChange={setFocus}
              options={FOCUSES.map((f) => ({ value: f, label: FOCUS_INFO[f].name }))}
            />
            <Select label="Gym" value={where} onChange={(e) => setWhere(e.target.value)}>
              {allGyms().map((g) => (
                <option key={g.id} value={g.id}>
                  {g.short}
                </option>
              ))}
            </Select>
          </>
        ) : (
          <Field label="Name" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
        )}
        <Field label="Day" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <div className="flex gap-3">
          <Field
            label="Starts"
            type="time"
            value={start}
            onChange={(e) => {
              const v = e.target.value
              if (start && end && v) setEnd(fromMin(Math.min(1439, toMin(v) + Math.max(15, toMin(end) - toMin(start)))))
              setStart(v)
            }}
          />
          <Field label="Ends" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        {!workout && <Field label="Place (optional)" value={location} maxLength={300} onChange={(e) => setLocation(e.target.value)} />}
        {!old && (
          <Field
            label="Repeat weekly until (optional)"
            type="date"
            min={date}
            max={addDays(date || '2027-01-01', 364)}
            value={until}
            onChange={(e) => setUntil(e.target.value)}
          />
        )}
        {old?.series && (
          <Segmented
            label="Apply to"
            value={scope}
            onChange={setScope}
            options={[
              { value: 'one', label: 'Only this one' },
              { value: 'following', label: 'This and later' },
            ]}
          />
        )}
        {problem && (title || date !== initial.date || end <= start) && <Note>{problem}</Note>}
        {old && (
          <Button
            look="danger"
            onClick={() =>
              scope === 'following' && !sure ? setSure(true) : undoable('Removed', removeEvent(getState().events, old, scope))
            }
          >
            {sure ? 'Tap again to remove them all' : scope === 'following' ? 'Remove this and later' : 'Remove'}
          </Button>
        )}
      </div>
    </Sheet>
  )
}
