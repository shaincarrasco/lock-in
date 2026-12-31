import { useState } from 'react'
import { toast } from 'sonner'
import { NUTRIENTS } from '../../data/nutrients.ts'
import { FOCUS_INFO, FOCUSES, type Focus } from '../../data/plan.ts'
import { shortDate, toDay, today, WEEKDAYS } from '../../lib/dates.ts'
import { getKey } from '../../lib/foodphoto.ts'
import { eraseAll, useAccount, why } from '../../lib/account.ts'
import { showPhone } from '../../lib/phone.ts'
import { whole } from '../../lib/targets.ts'
import type { State } from '../../lib/schema.ts'
import { getState, newId, setState, useStore } from '../../lib/store.ts'
import { pack } from '../../lib/transfer.ts'
import { Button, Field, List, Row } from '../../ui/kit.tsx'
import { go } from '../../ui/hooks.ts'
import { Segmented } from '../../ui/Segmented.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { ImportSheet } from './ImportSheet.tsx'
import { KeyForm } from './KeyForm.tsx'
import { SYNC } from './sync.ts'
import { Reminders } from './Reminders.tsx'

const GOALS: { key: keyof State['goals']; label: string }[] = [
  { key: 'kcal', label: 'Calories' },
  { key: 'protein', label: 'Protein (g)' },
  { key: 'carbs', label: 'Carbs (g)' },
  { key: 'fat', label: 'Fat (g)' },
  { key: 'water', label: 'Water (oz)' },
  { key: 'sleep', label: 'Sleep (hours)' },
]

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? <Body onClose={onClose} /> : null
}
function Head({ children }: { children: string }) {
  return <h3 className="mt-7 mb-2.5 text-title font-bold first:mt-1">{children}</h3>
}
function Body({ onClose }: { onClose: () => void }) {
  const s = useStore((x) => x)
  const [importing, setImporting] = useState(false)
  const [hasKey, setHasKey] = useState(!!getKey())
  const [habit, setHabit] = useState('')
  const [sure, setSure] = useState(false)
  const account = useAccount()

  const done = () => setState(() => ({ backedUpAt: Date.now() }))
  const saveFile = async () => {
    const file = new File([JSON.stringify(getState())], `lock-in-${today()}.json`, { type: 'application/json' })
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] })
      else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(file)
        a.download = file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
      }
      done()
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('The backup could not be saved. Try the code instead.')
    }
  }
  const copyCode = async () => {
    try {
      // Safari only allows copying inside the tap itself, so it gets a promise instead of waiting for the text.
      const text = pack(getState()).then((t) => new Blob([t], { type: 'text/plain' }))
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })])
      done()
      toast('Copied. Paste it under Import on the other device.')
    } catch {
      toast('Copying is blocked here. Save a file instead.')
    }
  }
  return (
    <>
      <Sheet open onClose={onClose} title="Settings">
        <List className="mt-1">
          <Row
            title={s.profile?.name || 'You'}
            detail={whole(s.profile) ? 'Height, weight, goal' : 'Add your height, weight and goal'}
            chevron
            onClick={() => go('you')}
          />
          <Row
            title={account ? showPhone(account.phone) : 'Make an account'}
            detail={account ? SYNC[account.out ? 'out' : account.sync] : 'Open your log on any phone or computer'}
            chevron
            onClick={() => go('account')}
          />
        </List>

        <Head>Reminders</Head>
        <Reminders />

        <Head>Daily goals</Head>
        <div className="grid grid-cols-2 gap-3">
          {GOALS.map((g) => (
            <Field
              key={`${g.key}${s.goals[g.key]}`}
              label={g.label}
              type="number"
              inputMode="decimal"
              min={0}
              defaultValue={s.goals[g.key]}
              onBlur={(e) => {
                const n = Number(e.target.value)
                if (e.target.value && n >= 0 && n < 20000) setState((x) => ({ goals: { ...x.goals, [g.key]: n } }))
              }}
            />
          ))}
        </div>

        <Head>Your week</Head>
        <p className="mb-2.5 text-sub text-ink-2">Used when your calendar has no workouts that week.</p>
        <List>
          {WEEKDAYS.map((d, i) => (
            <Row
              key={d}
              title={d}
              trail={
                <select
                  aria-label={d}
                  value={s.week[i] ?? ''}
                  onChange={(e) =>
                    setState((x) => ({ week: x.week.map((w, k) => (k === i ? ((e.target.value || null) as Focus | null) : w)) }))
                  }
                  className="h-11 rounded-control bg-sunken px-3 font-semibold text-ink"
                >
                  <option value="">Rest</option>
                  {FOCUSES.map((f) => (
                    <option key={f} value={f}>
                      {FOCUS_INFO[f].name}
                    </option>
                  ))}
                </select>
              }
            />
          ))}
        </List>

        <Head>Habits</Head>
        <List>
          {s.habits.map((h) => (
            <Row
              key={h.id}
              title={h.name}
              trail={
                <button
                  type="button"
                  aria-label={`Remove ${h.name}`}
                  className="tap min-h-11 px-2 font-semibold text-bad"
                  onClick={() => setState((x) => ({ habits: x.habits.filter((y) => y.id !== h.id) }))}
                >
                  Remove
                </button>
              }
            />
          ))}
        </List>
        <form
          className="mt-3 flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!habit.trim()) return
            setState((x) => ({ habits: [...x.habits, { id: newId(), name: habit.trim() }] }))
            setHabit('')
          }}
        >
          <Field label="New habit" value={habit} maxLength={60} placeholder="Meditate" onChange={(e) => setHabit(e.target.value)} />
          <Button type="submit" look="soft" className="h-12" disabled={!habit.trim()}>
            Add
          </Button>
        </form>

        <Head>Look</Head>
        <Segmented
          label="Mode"
          value={s.mode}
          onChange={(mode) => setState(() => ({ mode }))}
          options={[
            { value: 'simple', label: 'Simple' },
            { value: 'full', label: 'Full' },
          ]}
        />
        <div className="h-2" />
        <Segmented
          label="Theme"
          value={s.theme}
          onChange={(theme) => setState(() => ({ theme }))}
          options={[
            { value: 'dark', label: 'Dark' },
            { value: 'light', label: 'Light' },
            { value: 'system', label: 'Match phone' },
          ]}
        />
        <div className="h-2" />
        <Segmented
          label="Body drawing"
          value={s.body}
          onChange={(body) => setState(() => ({ body }))}
          options={[
            { value: 'male', label: 'Male body' },
            { value: 'female', label: 'Female body' },
          ]}
        />

        <Head>Food photos</Head>
        <p className="mb-3 text-sub font-semibold">
          {hasKey ? 'Connected with your own key' : 'No key yet. The Claude app works without one.'}
        </p>
        <KeyForm key={String(hasKey)} onSaved={() => setHasKey(!!getKey())} />

        <Head>Your data</Head>
        <p className="mb-3 text-sub text-ink-2">
          {account ? 'Saved on this phone and in your account.' : 'Everything lives on this phone, so deleting the app deletes it.'}{' '}
          {s.backedUpAt ? `Last backup ${shortDate(toDay(new Date(s.backedUpAt)))}.` : 'No backup yet.'}
        </p>
        <div className="flex flex-col gap-2">
          <Button look="soft" onClick={() => void saveFile()}>
            Save a backup file
          </Button>
          <Button look="soft" onClick={() => void copyCode()}>
            Copy everything as a code
          </Button>
          <Button look="soft" onClick={() => setImporting(true)}>
            Import
          </Button>
          <Button
            look="danger"
            onClick={() => {
              if (!sure) return setSure(true)
              eraseAll().then(
                () => toast('Everything was erased'),
                (e: unknown) => toast(why(e)),
              )
            }}
          >
            {sure ? (account ? 'Tap again to erase it here and online' : 'Tap again to erase everything') : 'Erase everything'}
          </Button>
        </div>

        <Head>About the numbers</Head>
        <p className="text-sub text-ink-2">
          Food values come from the USDA National Nutrient Database, release 28 ({NUTRIENTS.length} nutrients). Daily values are the FDA's
          for adults. Weights go up when you hit the top of the rep range on every set. This is not medical advice.
        </p>
      </Sheet>
      <ImportSheet open={importing} onClose={() => setImporting(false)} />
    </>
  )
}
