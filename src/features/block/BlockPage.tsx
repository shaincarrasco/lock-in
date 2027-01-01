import { Copy } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { closeGate, gateLink, openGate, useAccount, why } from '../../lib/account.ts'
import { waits } from '../../lib/gate.ts'
import { inApp } from '../../lib/native.ts'
import { useStore } from '../../lib/store.ts'
import { go } from '../../ui/hooks.ts'
import { AppBlock } from './AppBlock.tsx'
import { Button, List, Note, Page, Row, Section, Switch } from '../../ui/kit.tsx'

const HERE = `${location.origin}${import.meta.env.BASE_URL}#/first`
const copy = (text: string) =>
  navigator.clipboard.writeText(text).then(
    () => toast('Copied'),
    () => toast('Copying is blocked here. Press and hold the link instead.'),
  )

/** Instagram and TikTok wait until the workout is done. The iPhone asks Lock each time one of them opens. */
export const BlockPage = () => (inApp ? <AppBlock /> : <LinkBlock />)

function LinkBlock() {
  const account = useAccount()
  const s = useStore((x) => x)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [sure, setSure] = useState(false)
  const run = async (f: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    await f().catch((e: unknown) => setError(e))
    setBusy(false)
  }
  const signedIn = account && !account.out
  const [now] = useState(Date.now)
  const waiting = waits(s, now, true).some(([from, to]) => from <= now && now < to)

  return (
    <Page title="Workout first" back>
      <p className="-mt-2 mb-5 text-ink-2 text-pretty">
        Open Instagram or TikTok before your workout is done and your iPhone sends you here instead. Rest days, optional workouts and days
        off never lock.
      </p>
      {!signedIn ? (
        <>
          <Note>This needs an account, so your iPhone has something to ask. It is free.</Note>
          <Button className="mt-4 w-full" onClick={() => go('account')}>
            Sign up or log in
          </Button>
        </>
      ) : (
        <List>
          <Row
            title="Wait for my workout"
            detail={busy ? 'One moment' : !s.gate ? 'Off' : waiting ? 'Locked right now' : 'Open right now'}
            trail={
              <Switch label="Wait for my workout" checked={!!s.gate} onChange={(on) => void (!busy && run(on ? openGate : closeGate))} />
            }
          />
        </List>
      )}
      {error !== null && (
        <div className="mt-3">
          <Note tone="bad">{why(error)}</Note>
        </div>
      )}
      {signedIn && s.gate && (
        <>
          <Section title="Or do push-ups">
            <p className="text-ink-2 text-pretty">
              One push-up opens both apps for one minute, on a day your workout is not done yet. The minutes run on the clock, in the app or
              not. Your workout still counts as open.
            </p>
            <Button look="soft" className="mt-3 w-full" onClick={() => go('pushups')}>
              Do push-ups
            </Button>
          </Section>
          <Section title="Set it up once">
            <ol className="divide-y divide-line rounded-card bg-surface">
              <Step n={1}>
                Open the Shortcuts app and make a new shortcut. Add an automation: <b>App</b>. Pick Instagram and TikTok, then{' '}
                <b>Is Opened</b>. If it asks, choose <b>Run Immediately</b>.
              </Step>
              <Step n={2} copy={{ label: 'Copy your link', text: gateLink(s.gate.key) }}>
                Add <b>Get Contents of URL</b> and paste this link.
              </Step>
              <Step n={3}>
                Add <b>Text</b>. Tap inside the box and pick <b>Contents of URL</b> from the row above the keyboard.
              </Step>
              <Step n={4}>
                Add <b>If</b>. Make it read: If <b>Text</b> <b>contains</b> <b>wait</b>. Tap the middle word to change it. No contains in
                the list? Then the first word is not Text. Hold it, tap Clear, and pick Text.
              </Step>
              <Step n={5} copy={{ label: 'Copy this page', text: HERE }}>
                Add <b>Open URLs</b> and paste this one. Drag it between <b>If</b> and <b>Otherwise</b>. Leave Otherwise empty.
              </Step>
              <Step n={6}>Save it and make sure it is turned on. The first time, tap Allow.</Step>
            </ol>
            <Button look="soft" className="mt-3 w-full" onClick={() => void (location.href = 'shortcuts://')}>
              Open Shortcuts
            </Button>
            <Check key={s.gate.key} link={gateLink(s.gate.key)} />
          </Section>
          <Section title="Good to know">
            <ul className="flex list-disc flex-col gap-2 pl-5 text-sub text-ink-2">
              <li>It works on iPhone and iPad. The app shows for a moment before it closes.</li>
              <li>It checks when you open the app. If your minutes end while you scroll, you can keep going until you leave.</li>
              <li>It cannot block Reels alone, so messages in Instagram wait too.</li>
              <li>With no signal, the apps open. After a workout in a dead zone, open Lock once you have signal.</li>
              <li>You can turn it off in Shortcuts. It is a wall you built, not a prison.</li>
              <li>Your link only ever says wait or open. If someone else gets it, make a new one.</li>
            </ul>
            <Button
              look="plain"
              className="mt-2 w-full"
              disabled={busy}
              onClick={() => {
                if (!sure) return setSure(true)
                setSure(false)
                void run(openGate).then(() => toast('New link made. Paste it in Shortcuts.'))
              }}
            >
              {sure ? 'The old link stops working. Tap again' : 'Make a new link'}
            </Button>
          </Section>
        </>
      )}
    </Page>
  )
}

function Step({ n, children, copy: c }: { n: number; children: ReactNode; copy?: { label: string; text: string } }) {
  return (
    <li className="flex gap-4 p-4">
      <span aria-hidden className="wide w-5 shrink-0 text-title leading-6 font-extrabold text-ink-2">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <p>{children}</p>
        {c && (
          <Button look="soft" className="mt-3 w-full" onClick={() => void copy(c.text)}>
            <Copy size={18} aria-hidden />
            {c.label}
          </Button>
        )}
      </div>
    </li>
  )
}

/** Asks the same question the iPhone will ask. */
function Check({ link }: { link: string }) {
  const [said, setSaid] = useState('')
  const ask = async () => {
    setSaid('Asking')
    try {
      const r = await fetch(link, { signal: AbortSignal.timeout(20_000) })
      setSaid(
        (await r.text()) === 'wait' ? 'It works. Your iPhone would send you back right now.' : 'It works. The apps would open right now.',
      )
    } catch {
      setSaid('No answer. Check your signal and try again.')
    }
  }
  return (
    <>
      <Button look="plain" className="mt-1 w-full" onClick={() => void ask()}>
        Test the link
      </Button>
      <p role="status" className="text-center text-sub text-ink-2">
        {said}
      </p>
    </>
  )
}
