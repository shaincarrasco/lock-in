import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ImportError, mergeSchedule, read, type Incoming } from '../../lib/transfer.ts'
import { replaceState, setState } from '../../lib/store.ts'
import { Button, Note } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'

export function ImportSheet({ open, onClose, initial = '' }: { open: boolean; onClose: () => void; initial?: string }) {
  return open ? <Body onClose={onClose} initial={initial} /> : null
}
function Body({ onClose, initial }: { onClose: () => void; initial: string }) {
  const [text, setText] = useState(initial)
  const [found, setFound] = useState<Incoming | null>(null)
  const [error, setError] = useState('')
  const check = async (value: string) => {
    setError('')
    try {
      setFound(await read(value))
    } catch (e) {
      setError(e instanceof ImportError ? e.message : 'That could not be read.')
    }
  }
  // A setup link already carries its code, so go straight to what is in it.
  useEffect(() => {
    if (initial) read(initial).then(setFound, () => setError('That setup link is cut off. Copy the whole link and try again.'))
  }, [initial])
  const apply = () => {
    if (!found) return
    if (found.kind === 'backup') replaceState({ ...found.state, welcomed: true })
    else setState((s) => mergeSchedule(s, found))
    toast(found.kind === 'backup' ? 'Everything is back' : `Added ${found.events.length} events`)
    onClose()
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title="Import"
      hint="A schedule, a calendar file (.ics) or a Lock In backup. It is read on this phone and never uploaded."
    >
      {found ? (
        <div className="flex flex-col gap-3">
          <Note>
            {found.kind === 'backup'
              ? 'This is a full backup. It replaces everything in the app on this phone.'
              : `Found ${found.events.length} events${found.courses.length ? ` and ${found.courses.length} classes to study for` : ''}. Your other data stays as it is.`}
          </Note>
          <Button onClick={apply}>{found.kind === 'backup' ? 'Replace everything' : 'Add them'}</Button>
          <Button look="soft" onClick={() => setFound(null)}>
            Back
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor="code" className="mb-1.5 block text-sub font-semibold">
              Paste a code
            </label>
            <textarea
              id="code"
              rows={4}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full rounded-control border border-line bg-surface p-3.5 break-all"
            />
          </div>
          {error && <Note tone="bad">{error}</Note>}
          <Button disabled={!text.trim()} onClick={() => void check(text)}>
            Read the code
          </Button>
          <div className="tap relative flex h-13 items-center justify-center rounded-control bg-sunken font-semibold focus-within:outline-3 focus-within:outline-rope-ink">
            Choose a file
            <input
              type="file"
              accept=".json,.ics,.txt,application/json,text/calendar"
              aria-label="Choose a file"
              className="absolute inset-0 cursor-pointer opacity-0"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void f.text().then(check)
              }}
            />
          </div>
        </div>
      )}
    </Sheet>
  )
}
