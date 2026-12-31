import { useState } from 'react'
import { toast } from 'sonner'
import { changePin, logout, newRecovery, syncNow, useAccount, why } from '../../lib/account.ts'
import { showPhone } from '../../lib/phone.ts'
import { go } from '../../ui/hooks.ts'
import { Button, List, Page, Row } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { LogIn, PinField, RecoveryCode, SignUp } from '../welcome/account.tsx'
import { SYNC } from './sync.ts'

const home = () => go('today')

/** Sign up, log in, or look after the account you have. */
export function AccountPage() {
  const account = useAccount()
  const [login, setLogin] = useState<string | null>(null)
  const [code, setCode] = useState('')
  if (code)
    return (
      <RecoveryCode
        code={code}
        onDone={() => {
          setCode('')
          setLogin(null)
        }}
      />
    )
  if (account && !account.out) return <Manage phone={account.phone} status={SYNC[account.sync]} onCode={setCode} />
  if (account || login !== null)
    return (
      <LogIn
        start={account ? showPhone(account.phone) : (login ?? '')}
        onBack={() => (account ? home() : setLogin(null))}
        onDone={home}
        onCode={setCode}
      />
    )
  return <SignUp onBack={home} onDone={setCode} onLogin={setLogin} onSkip={() => setLogin('')} skip="Log in" />
}

function Manage({ phone, status, onCode }: { phone: string; status: string; onCode: (code: string) => void }) {
  const [pin, setPin] = useState<string | null>(null)
  const [sure, setSure] = useState<'out' | 'code' | null>(null)
  const [unsaved, setUnsaved] = useState(false)
  const online = (f: () => Promise<void>) => void f().catch((e: unknown) => toast(why(e)))
  const leave = async () => {
    if (sure !== 'out') return setSure('out')
    if (await logout(unsaved)) {
      home()
      toast('Logged out. This phone is clear.')
    } else setUnsaved(true)
  }
  const recovery = async () => {
    if (sure !== 'code') return setSure('code')
    onCode(await newRecovery())
  }
  return (
    <Page title="Account" back>
      <p className="-mt-2 mb-5 text-ink-2">{showPhone(phone)}</p>
      <List>
        <Row
          title={status}
          trail={
            <Button look="plain" className="-mr-3" onClick={() => void syncNow()}>
              Sync now
            </Button>
          }
        />
        <Row title="Change my PIN" detail="Other phones get logged out" chevron onClick={() => setPin('')} />
        <Row
          title={sure === 'code' ? 'Tap again for a new code' : 'Get a new recovery code'}
          detail="The old one stops working"
          chevron
          onClick={() => online(recovery)}
        />
      </List>
      <Button look="danger" className="mt-6 w-full" onClick={() => online(leave)}>
        {unsaved
          ? 'Some logs are not online yet. Log out and lose them'
          : sure === 'out'
            ? 'Tap again to log out and clear this phone'
            : 'Log out'}
      </Button>
      <p className="mt-6 text-sub text-ink-2">
        Your log is stored locked, and your number and PIN are scrambled. Whoever runs Lock In holds the key, so do not keep anything in it
        you would not want them to see. To delete the account, use Erase everything in Settings.
      </p>
      {pin !== null && (
        <Sheet open onClose={() => setPin(null)} title="Pick a new PIN">
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (pin.length === 4)
                online(async () => {
                  await changePin(pin)
                  setPin(null)
                  toast('PIN changed')
                })
            }}
          >
            <PinField label="New 4-digit PIN" value={pin} onChange={setPin} fresh />
            <Button type="submit" disabled={pin.length !== 4}>
              Save
            </Button>
          </form>
        </Sheet>
      )}
    </Page>
  )
}
