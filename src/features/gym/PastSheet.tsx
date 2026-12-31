import { useState } from 'react'
import { exerciseById } from '../../data/exercises.ts'
import { gymById } from '../../data/gyms.ts'
import { FOCUS_INFO } from '../../data/plan.ts'
import { duration, relativeDay } from '../../lib/dates.ts'
import { volume } from '../../lib/progression.ts'
import type { Session } from '../../lib/schema.ts'
import { setState } from '../../lib/store.ts'
import { Button, List, Row } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { loadText, setsText } from './format.ts'

export function PastSheet({ session, onClose }: { session: Session; onClose: () => void }) {
  const [sure, setSure] = useState(false)
  const minutes = ((session.endedAt ?? session.startedAt) - session.startedAt) / 60_000
  return (
    <Sheet
      open
      onClose={onClose}
      title={`${FOCUS_INFO[session.focus].name}, ${relativeDay(session.date).toLowerCase()}`}
      hint={`${duration(minutes)} at ${gymById(session.gym).short}. ${Math.round(volume(session)).toLocaleString('en-US')} lb moved.`}
    >
      <List>
        {session.entries.map((e, i) => {
          const ex = exerciseById(e.exercise)
          return (
            <Row
              key={i}
              title={ex.name}
              detail={`${setsText(e.done)} reps`}
              trail={loadText(ex, Math.max(...e.done.map((d) => d.weight)))}
            />
          )
        })}
      </List>
      <Button
        look="danger"
        className="mt-3 w-full"
        onClick={() => {
          if (!sure) return setSure(true)
          setState((s) => ({ sessions: s.sessions.filter((x) => x.id !== session.id) }))
          onClose()
        }}
      >
        {sure ? 'Tap again to delete for good' : 'Delete workout'}
      </Button>
    </Sheet>
  )
}
