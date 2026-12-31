import { useState } from 'react'
import { toast } from 'sonner'
import { isTaken, join, login, reset, why } from '../../lib/account.ts'
import { cleanPhone } from '../../lib/phone.ts'
import { Button, Field, Note } from '../../ui/kit.tsx'
import { Shell } from './Shell.tsx'

export const PhoneField = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <Field
    label="Phone number"
    type="tel"
    inputMode="tel"
    autoComplete="tel"
    placeholder="312 555 0142"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className="h-14 text-title"
  />
)
export const PinField = ({
  label = '4-digit PIN',
  value,
  onChange,
  fresh,
}: {
  label?: string
  value: string
  onChange: (v: string) => void
  fresh?: boolean
}) => (
  <Field
    label={label}
    type="password"
    inputMode="numeric"
    autoComplete={fresh ? 'new-password' : 'current-password'}
    maxLength={4}
    value={value}
    onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
    className="h-14 text-head tracking-[0.5em]"
  />
)

/** Runs one online step at a time and keeps what went wrong next to the button. */
function useStep() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const run = async (f: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await f()
    } catch (e) {
      setError(e)
    }
    setBusy(false)
  }
  return { busy, error, run }
}

export function SignUp({
  onBack,
  onSkip,
  skip = 'Not now',
  onDone,
  onLogin,
}: {
  onBack: () => void
  onSkip?: () => void
  skip?: string
  onDone: (code: string) => void
  onLogin: (phone: string) => void
}) {
  const [phone, setPhone] = useState('')
  const [pin, setPin] = useState('')
  const { busy, error, run } = useStep()
  const number = cleanPhone(phone)
  return (
    <Shell
      title="Save it to your number."
      text="Your log goes online, so any phone or computer can open it. It is free."
      next="Make my account"
      busy={busy}
      ready={!!number && pin.length === 4}
      onNext={() => void run(async () => onDone(await join(number!, pin)))}
      onBack={onBack}
      {...(onSkip && { onSkip, skip })}
    >
      <div className="flex flex-col gap-4">
        <PhoneField value={phone} onChange={setPhone} />
        <PinField label="Pick a 4-digit PIN" value={pin} onChange={setPin} fresh />
        {error !== null && <Note tone="bad">{why(error)}</Note>}
        {isTaken(error) && (
          <Button look="soft" onClick={() => onLogin(phone)}>
            Log in
          </Button>
        )}
      </div>
    </Shell>
  )
}

export function LogIn({
  start = '',
  onBack,
  onDone,
  onCode,
}: {
  start?: string
  onBack: () => void
  onDone: () => void
  onCode: (code: string) => void
}) {
  const [phone, setPhone] = useState(start)
  const [pin, setPin] = useState('')
  const [code, setCode] = useState<string | null>(null)
  const { busy, error, run } = useStep()
  const number = cleanPhone(phone)
  const forgot = code !== null
  const toggle = () => {
    setCode(forgot ? null : '')
    setPin('')
  }
  return (
    <Shell
      title={forgot ? 'Set a new PIN.' : 'Welcome back.'}
      {...(forgot && { text: 'You need the recovery code you got when you signed up. Other phones get logged out.' })}
      next={forgot ? 'Set it' : 'Log in'}
      busy={busy}
      ready={!!number && pin.length === 4 && (!forgot || code.length >= 16)}
      onNext={() =>
        void run(async () => {
          if (forgot) return onCode(await reset(number!, code, pin))
          await login(number!, pin)
          onDone()
        })
      }
      onBack={onBack}
    >
      <div className="flex flex-col gap-4">
        <PhoneField value={phone} onChange={setPhone} />
        {forgot && (
          <Field
            label="Recovery code"
            value={code}
            maxLength={40}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => setCode(e.target.value)}
            className="h-14"
          />
        )}
        <PinField label={forgot ? 'New 4-digit PIN' : '4-digit PIN'} value={pin} onChange={setPin} fresh={forgot} />
        {error !== null && <Note tone="bad">{why(error)}</Note>}
        <Button look="plain" className="self-start px-0" onClick={toggle}>
          {forgot ? 'I remember my PIN' : 'I forgot my PIN'}
        </Button>
      </div>
    </Shell>
  )
}

export function RecoveryCode({ code, onDone }: { code: string; onDone: () => void }) {
  const copy = () =>
    navigator.clipboard.writeText(code).then(
      () => toast('Copied. Paste it in your notes.'),
      () => toast('Copying is blocked here. Write it down.'),
    )
  return (
    <Shell
      title="Keep this code."
      text="It is the only way back in if you forget your PIN. You will not see it again."
      next="I saved it"
      onNext={onDone}
    >
      <p aria-label="Recovery code" className="wide rounded-card bg-surface px-4 py-7 text-center text-head font-bold select-text">
        {code.slice(0, 9)}
        <br />
        {code.slice(10)}
      </p>
      <Button look="soft" className="mt-3 w-full" onClick={() => void copy()}>
        Copy it
      </Button>
    </Shell>
  )
}
