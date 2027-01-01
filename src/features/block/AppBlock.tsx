import { useState } from 'react'
import { waits } from '../../lib/gate.ts'
import { block, tell, useShield } from '../../lib/native.ts'
import { useStore } from '../../lib/store.ts'
import { go } from '../../ui/hooks.ts'
import { Button, List, Note, Page, Row, Section, Switch } from '../../ui/kit.tsx'

/** In the iPhone app the phone itself does the blocking, through Apple's Screen Time. No account, no link, no Shortcuts. */
export function AppBlock() {
  const s = useStore((x) => x)
  const shield = useShield()
  const [busy, setBusy] = useState(false)
  const [now] = useState(Date.now)
  const run = (f: () => Promise<unknown>) => {
    setBusy(true)
    void f()
      .catch(() => {})
      .finally(() => setBusy(false))
  }
  const waiting = waits(s, now, true).some(([from, to]) => from <= now && now < to)
  const picked = shield.picked
  const turn = async (on: boolean) => {
    const after = await block(on)
    // Nothing waits until something is picked, so that comes right after.
    if (on && after.on && !after.picked) await tell('pick')
  }
  return (
    <Page title="Workout first" back>
      <p className="-mt-2 mb-5 text-ink-2 text-pretty">
        Pick the apps that eat your day. They stay shut until your workout is saved. Rest days, optional workouts and days off never lock.
      </p>
      <List>
        <Row
          title="Wait for my workout"
          detail={busy ? 'One moment' : !shield.on ? 'Off' : !picked ? 'Pick apps first' : waiting ? 'Locked right now' : 'Open right now'}
          trail={<Switch label="Wait for my workout" checked={shield.on} onChange={(on) => !busy && run(() => turn(on))} />}
        />
        {shield.on && (
          <Row
            title="Apps that wait"
            detail={picked ? `${picked} picked` : 'None yet'}
            chevron
            onClick={() => !busy && run(() => tell('pick'))}
          />
        )}
      </List>
      {shield.why && (
        <div className="mt-3">
          <Note tone="bad">{shield.why}</Note>
          <Button look="soft" className="mt-3 w-full" onClick={() => void tell('settings')}>
            Open phone settings
          </Button>
        </div>
      )}
      {shield.on && (
        <Section title="Or do push-ups">
          <p className="text-ink-2 text-pretty">
            One push-up opens them for one minute, on a day your workout is not done yet. When the minutes are up they shut, even while you
            scroll.
          </p>
          <Button look="soft" className="mt-3 w-full" onClick={() => go('pushups')}>
            Do push-ups
          </Button>
        </Section>
      )}
      <Section title="Good to know">
        <ul className="flex list-disc flex-col gap-2 pl-5 text-sub text-ink-2">
          <li>It works with no signal and no account.</li>
          <li>It cannot block Reels alone, so messages in Instagram wait too.</li>
          <li>Apple keeps the apps you pick private. Lock only sees how many.</li>
          <li>You can turn it off here any time. It is a wall you built, not a prison.</li>
        </ul>
      </Section>
    </Page>
  )
}
