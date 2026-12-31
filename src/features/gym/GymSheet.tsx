import { Check, ChevronLeft, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { ALL_EQUIPMENT, EQUIPMENT, equipmentAt, GYMS, gymById, type Equipment } from '../../data/gyms.ts'
import { setState, useStore } from '../../lib/store.ts'
import { Button, List, Row, Switch } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { moveSession } from '../../lib/training.ts'
import { switchGym } from './actions.ts'

export function GymSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const gym = useStore((s) => s.active?.gym ?? s.gym)
  const checks = useStore((s) => s.checks)
  const [checking, setChecking] = useState<string | null>(null)
  const close = () => {
    onClose()
    setTimeout(() => setChecking(null), 300)
  }
  const toCheck = (id: string) => ALL_EQUIPMENT.filter((e) => gymById(id).equipment[e] === 'likely' && checks[id]?.[e] === undefined).length

  if (checking) return <Checklist id={checking} open={open} onClose={close} onBack={() => setChecking(null)} />
  return (
    <Sheet open={open} onClose={close} title="Where are you?" hint="Same muscles, different equipment. Your plan changes with the gym.">
      <List>
        {GYMS.map((g) => (
          <Row
            key={g.id}
            label={`${g.short}${g.id === gym ? ', current gym' : ''}`}
            title={g.short}
            detail={g.address}
            onClick={() => {
              switchGym(g.id)
              close()
            }}
            trail={g.id === gym ? <Check size={22} strokeWidth={3} className="text-rope-ink" aria-hidden /> : undefined}
          />
        ))}
      </List>
      <Button look="plain" className="mt-3 w-full" onClick={() => setChecking(gym)}>
        Check its equipment{toCheck(gym) ? ` (${toCheck(gym)} unsure)` : ''}
      </Button>
    </Sheet>
  )
}

function Checklist({ id, open, onClose, onBack }: { id: string; open: boolean; onClose: () => void; onBack: () => void }) {
  const gym = gymById(id)
  const checks = useStore((s) => s.checks)
  const have = equipmentAt(id, checks)
  const set = (e: Equipment, v: boolean) =>
    setState((s) => {
      const next = { ...s.checks, [id]: { ...s.checks[id], [e]: v } }
      // A workout in progress picks up the change for exercises not started yet.
      return { checks: next, ...(s.active?.gym === id && { active: moveSession(s.active, id, s.sessions, next) }) }
    })
  const status = (e: Equipment) =>
    checks[id]?.[e] !== undefined
      ? 'You checked this'
      : gym.equipment[e] === 'yes'
        ? gym.source
          ? 'Listed by the gym'
          : 'Part of this plan'
        : gym.equipment[e] === 'likely'
          ? 'Likely, not confirmed'
          : gym.source
            ? 'Not listed'
            : undefined
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={gym.short}
      hint={gym.found}
      footer={
        <Button look="soft" className="w-full" onClick={onBack}>
          <ChevronLeft size={18} aria-hidden />
          All gyms
        </Button>
      }
    >
      <p className="mb-3 text-sub text-ink-2">
        {gym.hours}.{' '}
        {gym.source && (
          <a className="font-semibold text-rope-ink underline underline-offset-2" href={gym.source.url} target="_blank" rel="noreferrer">
            {gym.source.label}
            <ExternalLink size={13} className="ml-1 inline" aria-hidden />
          </a>
        )}
      </p>
      <p className="mb-2 font-semibold">
        {gym.home ? 'Turn on anything else you have.' : 'Next time you are there, flip anything that is wrong.'}
      </p>
      <List>
        {ALL_EQUIPMENT.filter((e) => gym.home || e !== 'dumbbell').map((e) => (
          <Row
            key={e}
            title={EQUIPMENT[e]}
            detail={status(e)}
            trail={<Switch label={EQUIPMENT[e]} checked={have.has(e)} onChange={(v) => set(e, v)} />}
          />
        ))}
      </List>
    </Sheet>
  )
}
