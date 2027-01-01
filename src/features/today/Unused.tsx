import { toast } from 'sonner'
import type { Day } from '../../lib/dates.ts'
import { hide, PARTS, unused } from '../../lib/layout.ts'
import { getState, setState, useStore } from '../../lib/store.ts'
import { Button } from '../../ui/kit.tsx'

/** Offers to clear away what someone never touches. Once, in one tap, and it comes back in one tap. */
export function Unused({ today }: { today: Day }) {
  const s = useStore((x) => x)
  const ids = unused(s, today)
  if (!ids.length) return null
  const names = ids.map((id) => PARTS.find((p) => p.id === id)!.name)
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
  const clear = () => {
    const { parts, tabsOff } = getState()
    setState((x) => hide(x, ids, today))
    toast('Hidden. Bring any back in Settings, Today and app bar.', {
      action: { label: 'Undo', onClick: () => setState(() => ({ parts, tabsOff })) },
    })
  }
  return (
    <section aria-label="Not using these" className="mt-8 rounded-card bg-surface p-4">
      <h2 className="font-semibold">Not using these?</h2>
      <p className="mt-1 text-sub text-ink-2">{list}. Nothing there for two weeks. Nothing gets deleted.</p>
      <div className="mt-3 flex gap-2">
        <Button look="soft" className="flex-1" onClick={clear}>
          Hide them
        </Button>
        <Button look="plain" className="flex-1" onClick={() => setState((x) => ({ parts: { ...x.parts, asked: today } }))}>
          Keep them
        </Button>
      </div>
    </section>
  )
}
