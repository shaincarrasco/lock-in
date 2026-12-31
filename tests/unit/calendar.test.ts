import { describe, expect, it } from 'vitest'
import { editEvent, layout, removeEvent, repeatWeekly } from '../../src/lib/calendar.ts'
import { addDays, clock, diffDays, weekday, weekOf } from '../../src/lib/dates.ts'
import { emptyState, type CalendarEvent } from '../../src/lib/schema.ts'
import { mergeSchedule, pack, parseIcs, read } from '../../src/lib/transfer.ts'

const ev = (id: string, start: string, end: string): CalendarEvent => ({
  id,
  type: 'event',
  title: id,
  date: '2027-01-04',
  start,
  end,
  location: '',
})
let n = 0
const id = () => `id${n++}`

it('counts days across the clock change', () => {
  expect(addDays('2027-03-13', 1)).toBe('2027-03-14')
  expect(addDays('2027-03-14', 1)).toBe('2027-03-15')
  expect(diffDays('2027-03-01', '2027-04-01')).toBe(31)
  expect(weekday('2027-01-04')).toBe(0)
  expect(weekOf('2027-01-10')[0]).toBe('2027-01-04')
  expect([clock('00:05'), clock('12:00'), clock('15:30')]).toEqual(['12:05 AM', '12 PM', '3:30 PM'])
})
describe('day layout', () => {
  it('splits the width only where events overlap', () => {
    const p = layout([ev('a', '09:00', '10:00'), ev('b', '09:30', '10:30'), ev('c', '10:30', '11:00')])
    expect(p.map((x) => [x.event.id, x.lane, x.lanes])).toEqual([
      ['a', 0, 2],
      ['b', 1, 2],
      ['c', 0, 1],
    ])
  })
  it('runs past-midnight events to the end of the day', () => expect(layout([ev('a', '23:00', '01:00')])[0]!.height).toBe(60))
})
describe('repeating events', () => {
  const series = repeatWeekly(
    { type: 'event', title: 'Club', date: '2027-01-04', start: '18:00', end: '19:00', location: '' },
    '2027-01-25',
    id,
  )
  it('includes the last day', () => expect(series.map((e) => e.date)).toEqual(['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25']))
  it('moves one or all following', () => {
    const one = editEvent(series, series[1]!, { date: '2027-01-12' }, 'one')
    expect(one.map((e) => e.date)).toEqual(['2027-01-04', '2027-01-12', '2027-01-18', '2027-01-25'])
    const rest = editEvent(series, series[1]!, { date: '2027-01-12', start: '20:00' }, 'following')
    expect(rest.map((e) => e.date)).toEqual(['2027-01-04', '2027-01-12', '2027-01-19', '2027-01-26'])
    expect(rest[0]!.start).toBe('18:00')
  })
  it('removes one or all following', () => {
    expect(removeEvent(series, series[1]!, 'one')).toHaveLength(3)
    expect(removeEvent(series, series[1]!, 'following')).toHaveLength(1)
  })
})
describe('importing', () => {
  const schedule = {
    events: [{ id: 'c1', type: 'class', ref: 'c', title: 'Class', start: '2027-03-15T10:10:00-05:00', end: '2027-03-15T11:40:00-05:00' }],
    classes: [{ id: 'c', code: 'ABC 1', title: 'Class' }],
    daysOff: [{ start: '2027-03-22', end: '2027-03-23', title: 'Break' }],
  }
  it('keeps the written time and never doubles events', async () => {
    const inc = await read(await pack(schedule))
    if (inc.kind !== 'schedule') throw new Error('wrong kind')
    expect(inc.events[0]).toMatchObject({ date: '2027-03-15', start: '10:10', end: '11:40', series: 'c' })
    expect(inc.events).toHaveLength(3)
    const once = { ...emptyState(), ...mergeSchedule(emptyState(), inc) }
    expect(mergeSchedule(once, inc).events).toHaveLength(3)
    expect(mergeSchedule(once, inc).courses).toHaveLength(1)
  })
  it('round-trips a backup and accepts a full link', async () => {
    const s = { ...emptyState(), gym: 'ymca-evanston' }
    expect(await read(`https://x.test/#setup=${await pack(s)}`)).toEqual({ kind: 'backup', state: s })
  })
  it('explains a broken code', async () => {
    await expect(read('lockin1.abc')).rejects.toThrow('cut off')
    await expect(read('{"a":1}')).rejects.toThrow('does not look like')
  })
  it('reads weekly calendar files with exceptions', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'UID:1',
      'SUMMARY:Lab\\, room 2',
      'DTSTART;TZID=America/Chicago:20270104T090000',
      'DTEND;TZID=America/Chicago:20270104T100000',
      'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270113',
      'EXDATE;TZID=America/Chicago:20270106T090000',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n')
    expect(parseIcs(ics).map((e) => [e.title, e.date, e.start])).toEqual([
      ['Lab, room 2', '2027-01-04', '09:00'],
      ['Lab, room 2', '2027-01-11', '09:00'],
      ['Lab, room 2', '2027-01-13', '09:00'],
    ])
  })
})
