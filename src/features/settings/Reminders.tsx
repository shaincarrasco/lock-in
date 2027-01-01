import { useState } from 'react'
import { clock, relativeDay, timeOf, toDay } from '../../lib/dates.ts'
import { NAGS } from '../../lib/nags.ts'
import { inApp, tell } from '../../lib/native.ts'
import { canPush, forgetSender, getSender, readSender, saveSender, turnOff, turnOn, useReminders } from '../../lib/reminders.ts'
import { setState, useStore } from '../../lib/store.ts'
import { Button, Field, List, Note, Row, Switch } from '../../ui/kit.tsx'
import { Segmented } from '../../ui/Segmented.tsx'

export function Reminders() {
  const nag = useStore((s) => s.nag)
  const status = useReminders()
  const [ready, setReady] = useState(inApp || !!getSender())
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const change = (c: Partial<typeof nag>) => setState((s) => ({ nag: { ...s.nag, ...c } }))

  if (!ready)
    return (
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!readSender(code)) return setError('That is not a full reminder code. Copy all of it and try again.')
          saveSender(code)
          setError('')
          setReady(true)
        }}
      >
        <p className="text-sub text-ink-2">
          Your phone buzzes again and again until you log it. This needs a private reminder code, because something has to send them while
          the app is closed.
        </p>
        <Field label="Reminder code" value={code} autoCapitalize="off" autoCorrect="off" onChange={(e) => setCode(e.target.value)} />
        {error && <Note tone="bad">{error}</Note>}
        <Button type="submit" look="soft" disabled={!code.trim()}>
          Connect
        </Button>
      </form>
    )

  const next = status.next ? `Next ${relativeDay(toDay(new Date(status.next))).toLowerCase()} at ${clock(timeOf(status.next))}` : ''
  const detail =
    busy || status.state === 'sending'
      ? 'Setting up'
      : !nag.on
        ? 'Off'
        : status.state === 'on'
          ? next || 'Nothing left to nag about'
          : 'Not sending'
  const toggle = async (on: boolean) => {
    setBusy(true)
    setError('')
    if (on) setError((await turnOn()) ?? '')
    else await turnOff()
    setBusy(false)
  }
  return (
    <div className="flex flex-col gap-3">
      <List>
        <Row
          title="Nag me until I log it"
          detail={detail}
          trail={<Switch checked={nag.on} onChange={(v) => void (!busy && toggle(v))} label="Nag me until I log it" />}
        />
      </List>
      {!inApp && !canPush() && <Note>Open Lock from its Home Screen icon to turn these on. Safari tabs cannot get them.</Note>}
      {(error || (nag.on && status.state === 'failed')) && <Note tone="bad">{error || status.why}</Note>}
      {nag.on && (
        <>
          <div>
            <p className="mb-1.5 text-sub font-semibold">Repeat every</p>
            <Segmented
              label="Repeat every"
              value={String(nag.every)}
              onChange={(v) => change({ every: Number(v) })}
              options={['5', '10', '15', '30'].map((value) => ({ value, label: `${value} min` }))}
            />
          </div>
          <div className="flex gap-3">
            <Field label="From" type="time" value={nag.from} onChange={(e) => e.target.value && change({ from: e.target.value })} />
            <Field label="Until" type="time" value={nag.to} onChange={(e) => e.target.value && change({ to: e.target.value })} />
          </div>
          <List>
            {NAGS.map((n) => {
              const on = !nag.off.includes(n.id)
              return (
                <Row
                  key={n.id}
                  title={n.name}
                  trail={
                    <Switch
                      label={`Remind me about ${n.name.toLowerCase()}`}
                      checked={on}
                      onChange={() => change({ off: on ? [...nag.off, n.id] : nag.off.filter((x) => x !== n.id) })}
                    />
                  }
                />
              )
            })}
          </List>
          <p className="text-sub text-ink-2">
            Quiet during classes and workouts. A phone on silent stays silent, so check that Lock has sounds on in your phone settings and
            is allowed in your Focus.{' '}
            {inApp ? 'Open Lock once a day to keep them coming often.' : 'The sender keeps only times and locked messages it cannot read.'}
          </p>
        </>
      )}
      {inApp && status.state === 'failed' && (
        <Button look="soft" onClick={() => void tell('settings')}>
          Open phone settings
        </Button>
      )}
      {!inApp && !nag.on && (
        <Button
          look="plain"
          onClick={() => {
            forgetSender()
            setReady(false)
          }}
        >
          Use a different code
        </Button>
      )}
    </div>
  )
}
