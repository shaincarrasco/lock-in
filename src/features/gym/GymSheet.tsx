import { Check, ChevronLeft, ExternalLink, Plus } from 'lucide-react'
import { useState } from 'react'
import { ALL_EQUIPMENT, allGyms, EQUIPMENT, equipmentAt, gymById, isOwn, type Equipment, type Gym, type OwnGym } from '../../data/gyms.ts'
import { newId, setState, useStore } from '../../lib/store.ts'
import { Button, Field, List, Row, Switch } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { moveSession } from '../../lib/training.ts'
import { switchGym } from './actions.ts'

export function GymSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const gym = useStore((s) => s.active?.gym ?? s.gym)
  const checks = useStore((s) => s.checks)
  const [checking, setChecking] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const close = () => {
    onClose()
    setTimeout(() => {
      setChecking(null)
      setAdding(false)
    }, 300)
  }
  const toCheck = (id: string) => ALL_EQUIPMENT.filter((e) => gymById(id).equipment[e] === 'likely' && checks[id]?.[e] === undefined).length

  if (adding)
    return (
      <AddGym
        open={open}
        onClose={close}
        onBack={() => setAdding(false)}
        onAdded={(id) => {
          switchGym(id)
          setAdding(false)
          setChecking(id)
        }}
      />
    )
  if (checking) return <Checklist id={checking} open={open} onClose={close} onBack={() => setChecking(null)} />
  return (
    <Sheet open={open} onClose={close} title="Where are you?" hint="Same muscles, different equipment. Your plan changes with the gym.">
      {groups(gym).map(([name, list]) => (
        <section key={name} className="mb-4">
          {name && <h3 className="mb-2 text-sub font-semibold text-ink-2">{name}</h3>}
          <List>
            {list.map((g) => (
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
        </section>
      ))}
      <Button look="soft" className="w-full" onClick={() => setAdding(true)}>
        <Plus size={19} aria-hidden />
        Add my gym
      </Button>
      <Button look="plain" className="mt-1 w-full" onClick={() => setChecking(gym)}>
        Check its equipment{toCheck(gym) ? ` (${toCheck(gym)} unsure)` : ''}
      </Button>
    </Sheet>
  )
}

/** Anyone's gyms first, then the ones looked up near Chicago. The group with the current gym leads. */
function groups(current: string): [string, Gym[]][] {
  const near = allGyms().filter((g) => g.source)
  const rest = allGyms().filter((g) => !g.source)
  const both: [string, Gym[]][] = [
    ['Anywhere', rest],
    ['Around Chicago', near],
  ]
  return near.some((g) => g.id === current) ? both.toReversed() : both
}

const FROM: { value: OwnGym['from']; name: string; detail: string }[] = [
  { value: 'full', name: 'Most things', detail: 'Racks, cables, machines and dumbbells' },
  { value: 'dumbbells', name: 'Dumbbells and a bench', detail: 'A hotel, an office or a small gym' },
  { value: 'nothing', name: 'I will pick', detail: 'Start empty and turn on what it has' },
]
function AddGym({
  open,
  onClose,
  onBack,
  onAdded,
}: {
  open: boolean
  onClose: () => void
  onBack: () => void
  onAdded: (id: string) => void
}) {
  const [name, setName] = useState('')
  const add = (from: OwnGym['from']) => {
    const id = `gym-${newId()}`
    setState((s) => ({ gyms: [...s.gyms, { id, name: name.trim(), from }] }))
    onAdded(id)
  }
  return (
    <Sheet open={open} onClose={onClose} title="Add my gym" back={{ label: 'All gyms', onClick: onBack }} page="add">
      <Field label="Name" value={name} maxLength={40} placeholder="Planet Fitness" onChange={(e) => setName(e.target.value)} />
      <p className="mt-5 mb-2 text-sub font-semibold">What does it have?</p>
      <div className="flex flex-col gap-2.5">
        {FROM.map((f) => (
          <button
            key={f.value}
            type="button"
            disabled={!name.trim()}
            onClick={() => add(f.value)}
            className="tap min-h-16 rounded-card bg-surface px-4 py-3 text-left disabled:text-ink-3"
          >
            <span className="block font-bold">{f.name}</span>
            <span className="text-sub text-ink-2">{f.detail}</span>
          </button>
        ))}
      </div>
      {!name.trim() && <p className="mt-3 text-sub text-ink-2">Type a name first. You can fix the equipment after.</p>}
    </Sheet>
  )
}

function Checklist({ id, open, onClose, onBack }: { id: string; open: boolean; onClose: () => void; onBack: () => void }) {
  const gym = gymById(id)
  const checks = useStore((s) => s.checks)
  const have = equipmentAt(id, checks)
  const [sure, setSure] = useState(false)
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
          : undefined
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
        {isOwn(id)
          ? 'Flip anything that is wrong. You can change it any time.'
          : gym.home
            ? 'Turn on anything else you have.'
            : 'Next time you are there, flip anything that is wrong.'}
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
      {isOwn(id) && (
        <Button
          look="danger"
          className="mt-4 w-full"
          onClick={() => {
            if (!sure) return setSure(true)
            setState((s) => ({
              gyms: s.gyms.map((g) => (g.id === id ? { ...g, gone: true } : g)),
              ...(s.gym === id && { gym: 'full-gym' }),
            }))
            onBack()
          }}
        >
          {sure ? 'Tap again to remove it' : 'Remove this gym'}
        </Button>
      )}
    </Sheet>
  )
}
