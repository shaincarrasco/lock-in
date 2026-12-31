import { ArrowDown, ArrowUp } from 'lucide-react'
import { flip, movePart, partOrder, PARTS, TABS } from '../../../lib/layout.ts'
import { setState, useStore } from '../../../lib/store.ts'
import { Button, List, Row, Switch } from '../../../ui/kit.tsx'
import { Segmented } from '../../../ui/Segmented.tsx'
import { HabitList } from './Goals.tsx'
import { Head } from './Head.tsx'

const NAME = new Map(PARTS.map((p) => [p.id, p.name]))

/** What Today shows and in what order, and what the app bar holds. */
export function Layout() {
  const parts = useStore((s) => s.parts)
  const tabsOff = useStore((s) => s.tabsOff)
  const mode = useStore((s) => s.mode)
  const order = partOrder(parts)
  return (
    <>
      <Head>Today opens as</Head>
      <Segmented
        label="Today opens as"
        value={mode}
        onChange={(m) => setState(() => ({ mode: m }))}
        options={[
          { value: 'simple', label: 'Simple' },
          { value: 'full', label: 'Full' },
        ]}
      />
      <Head>On Today</Head>
      <p className="mb-2.5 text-sub text-ink-2">Turn off what you do not track and it stops asking. The arrows set the order in Full.</p>
      <List>
        {order.map((id, i) => {
          const name = NAME.get(id)!
          const on = !parts.off.includes(id)
          return (
            <Row
              key={id}
              title={<span className={on ? '' : 'text-ink-2'}>{name}</span>}
              trail={
                <span className="-mr-1.5 flex items-center">
                  <button
                    type="button"
                    aria-label={`Move ${name} up`}
                    disabled={i === 0}
                    onClick={() => setState((s) => ({ parts: movePart(s.parts, id, -1) }))}
                    className="tap grid size-11 place-items-center text-ink"
                  >
                    <ArrowUp size={19} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${name} down`}
                    disabled={i === order.length - 1}
                    onClick={() => setState((s) => ({ parts: movePart(s.parts, id, 1) }))}
                    className="tap mr-1 grid size-11 place-items-center text-ink"
                  >
                    <ArrowDown size={19} />
                  </button>
                  <Switch
                    label={`Show ${name}`}
                    checked={on}
                    onChange={() => setState((s) => ({ parts: { ...s.parts, off: flip(s.parts.off, id) } }))}
                  />
                </span>
              }
            />
          )
        })}
      </List>
      <Button look="plain" className="mt-2 w-full" onClick={() => setState(() => ({ parts: { order: [], off: [] } }))}>
        Put it back how it was
      </Button>
      <Head>App bar</Head>
      <List>
        {TABS.map((t) => (
          <Row
            key={t.id}
            title={t.name}
            trail={
              <Switch
                label={`Show ${t.name} in the app bar`}
                checked={!tabsOff.includes(t.id)}
                onChange={() => setState((s) => ({ tabsOff: flip(s.tabsOff, t.id) }))}
              />
            }
          />
        ))}
      </List>
      <Head>Habits</Head>
      <HabitList />
    </>
  )
}
