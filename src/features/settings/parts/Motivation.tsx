import { useState } from 'react'
import { TONES } from '../../../data/push.ts'
import { setState, useStore } from '../../../lib/store.ts'
import { List, Row, Switch } from '../../../ui/kit.tsx'
import { cn } from '../../../ui/cn.ts'
import { Head } from './Head.tsx'

export function Motivation() {
  const { tone, why } = useStore((s) => s.drive)
  const [last, setLast] = useState(tone === 'off' ? 'straight' : tone)
  const change = (c: Partial<{ tone: typeof tone; why: string }>) => setState((s) => ({ drive: { ...s.drive, ...c } }))
  return (
    <>
      <List>
        <Row
          title="A push when you need it"
          detail="On Today, after a workout and in reminders"
          trail={<Switch label="A push when you need it" checked={tone !== 'off'} onChange={(on) => change({ tone: on ? last : 'off' })} />}
        />
      </List>
      {tone !== 'off' && (
        <>
          <Head>How it talks to you</Head>
          <div role="group" aria-label="How it talks to you" className="flex flex-col gap-2.5">
            {TONES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={t.id === tone}
                onClick={() => {
                  setLast(t.id)
                  change({ tone: t.id })
                }}
                className={cn('tap min-h-16 rounded-card px-4 py-3 text-left', t.id === tone ? 'bg-rope text-on-rope' : 'bg-surface')}
              >
                <span className="block font-bold">{t.name}</span>
                <span className={cn('text-sub', t.id !== tone && 'text-ink-2')}>{t.say}</span>
              </button>
            ))}
          </div>
          <Head>Why you are doing this</Head>
          <textarea
            aria-label="Why you are doing this"
            defaultValue={why}
            maxLength={160}
            rows={3}
            placeholder="To keep up with my kids"
            onBlur={(e) => change({ why: e.target.value.trim() })}
            className="block w-full resize-none rounded-control border border-line bg-surface px-4 py-3 outline-none focus:outline-3 focus:outline-rope-ink"
          />
          <p className="mt-2 text-sub text-ink-2">It comes back on the days you do not feel like it.</p>
        </>
      )}
    </>
  )
}
