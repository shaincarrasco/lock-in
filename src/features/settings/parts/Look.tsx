import { Check } from 'lucide-react'
import type { Look as Looks } from '../../../lib/schema.ts'
import { setState, useStore } from '../../../lib/store.ts'
import { List, Row, Switch } from '../../../ui/kit.tsx'
import { Segmented } from '../../../ui/Segmented.tsx'
import { Head } from './Head.tsx'

const COLORS: { value: Looks['color']; name: string }[] = [
  { value: 'blue', name: 'Blue' },
  { value: 'green', name: 'Green' },
  { value: 'clay', name: 'Clay' },
  { value: 'plum', name: 'Plum' },
  { value: 'stone', name: 'Stone' },
]

export function Look() {
  const s = useStore((x) => x)
  const set = (c: Partial<Looks>) => setState((x) => ({ look: { ...x.look, ...c } }))
  return (
    <>
      <Head>Theme</Head>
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
      <Head>Color</Head>
      <div role="radiogroup" aria-label="Color" className="grid grid-cols-5">
        {COLORS.map((c) => (
          <button
            key={c.value}
            type="button"
            role="radio"
            aria-checked={s.look.color === c.value}
            onClick={() => set({ color: c.value })}
            className="tap flex min-h-20 flex-col items-center gap-2 text-sub font-semibold"
          >
            <span data-color={c.value} className="grid size-12 place-items-center rounded-full bg-[var(--rope)] text-on-rope">
              {s.look.color === c.value && <Check size={22} strokeWidth={3} aria-hidden />}
            </span>
            {c.name}
          </button>
        ))}
      </div>
      <Head>Text size</Head>
      <Segmented
        label="Text size"
        value={s.look.text}
        onChange={(text) => set({ text })}
        options={[
          { value: 'normal', label: 'Normal' },
          { value: 'large', label: 'Large' },
          { value: 'larger', label: 'Largest' },
        ]}
      />
      <Head>Units</Head>
      <Segmented
        label="Units"
        value={s.look.units}
        onChange={(units) => set({ units })}
        options={[
          { value: 'us', label: 'Pounds, ounces' },
          { value: 'metric', label: 'Kilos, milliliters' },
        ]}
      />
      <Head>Body drawing</Head>
      <Segmented
        label="Body drawing"
        value={s.body}
        onChange={(body) => setState(() => ({ body }))}
        options={[
          { value: 'male', label: 'Male' },
          { value: 'female', label: 'Female' },
        ]}
      />
      <List className="mt-6">
        <Row
          title="Less movement"
          detail="Turns off sliding and zooming"
          trail={<Switch label="Less movement" checked={s.look.still} onChange={(still) => set({ still })} />}
        />
      </List>
    </>
  )
}
