import { Settings2 } from 'lucide-react'
import { useState } from 'react'
import { useAccount } from '../../lib/account.ts'
import { nextEvent } from '../../lib/calendar.ts'
import { clock, longDate, relativeDay, type Day } from '../../lib/dates.ts'
import { setState, useStore } from '../../lib/store.ts'
import { go, useNow, useToday } from '../../ui/hooks.ts'
import { Button, IconButton, Page } from '../../ui/kit.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { SettingsSheet } from '../settings/SettingsSheet.tsx'
import { Full } from './Full.tsx'
import { Simple } from './Simple.tsx'
import { Unused } from './Unused.tsx'
import { WeekStrip } from './WeekStrip.tsx'

export function TodayPage() {
  const today = useToday()
  const [picked, setPicked] = useState<Day | null>(null)
  const [settings, setSettings] = useState(false)
  const mode = useStore((s) => s.mode)
  const account = useAccount()
  const day = picked ?? today
  const pick = (d: Day) => {
    setPicked(d === today ? null : d)
    window.scrollTo({ top: 0 })
  }
  return (
    <Page
      title={relativeDay(day, today)}
      action={
        picked ? (
          <Button look="soft" aria-label="Back to today" onClick={() => pick(today)}>
            Today
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <div className="w-36">
              <Segmented
                label="Mode"
                value={mode}
                onChange={(m) => {
                  setState(() => ({ mode: m }))
                  window.scrollTo({ top: 0 })
                }}
                options={[
                  { value: 'simple', label: 'Simple' },
                  { value: 'full', label: 'Full' },
                ]}
              />
            </div>
            <IconButton label="Settings" onClick={() => setSettings(true)}>
              <Settings2 size={21} />
            </IconButton>
          </div>
        )
      }
    >
      <Line day={day} today={today} />
      <WeekStrip day={day} today={today} onPick={pick} />
      {mode === 'simple' ? <Simple key={day} day={day} today={today} /> : <Full key={day} day={day} today={today} onPick={pick} />}
      {day === today && <Unused today={today} />}
      {mode === 'simple' && (
        <Button
          look="soft"
          className="mt-8 min-h-13 w-full"
          onClick={() => {
            setState(() => ({ mode: 'full' }))
            window.scrollTo({ top: 0 })
          }}
        >
          Show everything
        </Button>
      )}
      {!account && (
        <Button look="plain" className="mt-3 min-h-13 w-full" onClick={() => go('account')}>
          Sign up or log in
        </Button>
      )}
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </Page>
  )
}

/** The next thing on the calendar, or just the date. */
function Line({ day, today }: { day: Day; today: Day }) {
  const now = new Date(useNow(30_000))
  const events = useStore((s) => s.events)
  const min = now.getHours() * 60 + now.getMinutes()
  const next =
    day === today
      ? nextEvent(
          events.filter((x) => x.type !== 'workout'),
          day,
          min,
        )
      : null
  if (!next?.start) return <p className="-mt-4 mb-4 text-ink-2">{longDate(day)}</p>
  const on = next.start <= `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return (
    <button
      type="button"
      onClick={() => go('calendar')}
      className="tap -mt-5 mb-3 flex min-h-11 max-w-full items-center text-left text-ink-2"
    >
      <span className="truncate">
        <b className="font-semibold text-ink">{next.title}</b> {on ? 'now' : `at ${clock(next.start)}`}
        {next.location && `, ${next.location}`}
      </span>
    </button>
  )
}
