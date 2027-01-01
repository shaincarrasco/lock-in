import { useState } from 'react'
import { useAccount } from '../../lib/account.ts'
import { getKey } from '../../lib/foodphoto.ts'
import { inApp, THEM, useBlocking } from '../../lib/native.ts'
import { showPhone } from '../../lib/phone.ts'
import { useStore } from '../../lib/store.ts'
import { whole } from '../../lib/targets.ts'
import { go } from '../../ui/hooks.ts'
import { List, Row } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { ImportSheet } from './ImportSheet.tsx'
import { KeyForm } from './KeyForm.tsx'
import { Data } from './parts/Data.tsx'
import { Goals } from './parts/Goals.tsx'
import { Layout } from './parts/Layout.tsx'
import { Look } from './parts/Look.tsx'
import { Motivation } from './parts/Motivation.tsx'
import { Workouts } from './parts/Workouts.tsx'
import { Reminders } from './Reminders.tsx'
import { SYNC } from './sync.ts'

const PAGES = {
  look: { title: 'Look', detail: 'Theme, color, text size, units' },
  today: { title: 'Today and app bar', detail: 'What shows, and in what order' },
  workouts: { title: 'Workouts', detail: 'How you log, length, rest, your week' },
  goals: { title: 'Daily goals', detail: 'Calories, protein, water, sleep' },
  motivation: { title: 'Motivation', detail: 'How it pushes you, and your reason' },
  reminders: { title: 'Reminders', detail: 'Nags you until it is logged' },
  photos: { title: 'Food photos', detail: 'Read by Claude' },
  data: { title: 'Your data', detail: 'Back up, import, erase' },
} as const
type Page = keyof typeof PAGES

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? <Body onClose={onClose} /> : null
}

/** A short list. Each line opens its own page in the same sheet. */
function Body({ onClose }: { onClose: () => void }) {
  const profile = useStore((s) => s.profile)
  const blocking = useBlocking()
  const [page, setPage] = useState<Page | null>(null)
  const [importing, setImporting] = useState(false)
  const account = useAccount()
  return (
    <>
      <Sheet
        page={page ?? 'list'}
        open
        onClose={onClose}
        title={page ? PAGES[page].title : 'Settings'}
        {...(page && { back: { label: 'Back to settings', onClick: () => setPage(null) } })}
      >
        {!page && (
          <>
            <List className="mt-1">
              <Row
                title={profile?.name || 'You'}
                detail={whole(profile) ? 'Height, weight, goal' : 'Add your height, weight and goal'}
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
            <List className="mt-3">
              <Row
                title="Workout first"
                detail={
                  blocking
                    ? `${THEM} wait`
                    : inApp
                      ? 'Lock the apps that eat your day until it is done'
                      : 'Make Instagram and TikTok wait for it'
                }
                chevron
                onClick={() => go('block')}
              />
              {(Object.keys(PAGES) as Page[]).map((id) => (
                <Row key={id} title={PAGES[id].title} detail={PAGES[id].detail} chevron onClick={() => setPage(id)} />
              ))}
            </List>
          </>
        )}
        {page === 'look' && <Look />}
        {page === 'today' && <Layout />}
        {page === 'workouts' && <Workouts />}
        {page === 'goals' && <Goals />}
        {page === 'motivation' && <Motivation />}
        {page === 'reminders' && <Reminders />}
        {page === 'photos' && <Photos />}
        {page === 'data' && <Data onImport={() => setImporting(true)} />}
      </Sheet>
      <ImportSheet open={importing} onClose={() => setImporting(false)} />
    </>
  )
}

function Photos() {
  const [hasKey, setHasKey] = useState(!!getKey())
  return (
    <>
      <p className="mb-3 text-sub font-semibold">
        {hasKey ? 'Connected with your own key' : 'No key yet. The Claude app works without one.'}
      </p>
      <KeyForm key={String(hasKey)} onSaved={() => setHasKey(!!getKey())} />
    </>
  )
}
