import { useState } from 'react'
import { toast } from 'sonner'
import { NUTRIENTS } from '../../../data/nutrients.ts'
import { eraseAll, useAccount, why } from '../../../lib/account.ts'
import { shortDate, toDay, today } from '../../../lib/dates.ts'
import { getState, setState, useStore } from '../../../lib/store.ts'
import { pack } from '../../../lib/transfer.ts'
import { Button } from '../../../ui/kit.tsx'

export function Data({ onImport }: { onImport: () => void }) {
  const s = useStore((x) => x)
  const account = useAccount()
  const [sure, setSure] = useState(false)
  const done = () => setState(() => ({ backedUpAt: Date.now() }))
  const saveFile = async () => {
    const file = new File([JSON.stringify(getState())], `lock-in-${today()}.json`, { type: 'application/json' })
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] })
      else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(file)
        a.download = file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
      }
      done()
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('The backup could not be saved. Try the code instead.')
    }
  }
  const copyCode = async () => {
    try {
      // Safari only allows copying inside the tap itself, so it gets a promise instead of waiting for the text.
      const text = pack(getState()).then((t) => new Blob([t], { type: 'text/plain' }))
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })])
      done()
      toast('Copied. Paste it under Import on the other device.')
    } catch {
      toast('Copying is blocked here. Save a file instead.')
    }
  }
  return (
    <>
      <p className="mb-3 text-sub text-ink-2">
        {account ? 'Saved on this phone and in your account.' : 'Everything lives on this phone, so deleting the app deletes it.'}{' '}
        {s.backedUpAt ? `Last backup ${shortDate(toDay(new Date(s.backedUpAt)))}.` : 'No backup yet.'}
      </p>
      <div className="flex flex-col gap-2">
        <Button look="soft" onClick={() => void saveFile()}>
          Save a backup file
        </Button>
        <Button look="soft" onClick={() => void copyCode()}>
          Copy everything as a code
        </Button>
        <Button look="soft" onClick={onImport}>
          Import
        </Button>
        <Button
          look="danger"
          onClick={() => {
            if (!sure) return setSure(true)
            eraseAll().then(
              () => toast('Everything was erased'),
              (e: unknown) => toast(why(e)),
            )
          }}
        >
          {sure ? (account ? 'Tap again to erase it here and online' : 'Tap again to erase everything') : 'Erase everything'}
        </Button>
      </div>

      <h3 className="mt-7 mb-2.5 text-title font-bold">About the numbers</h3>
      <p className="text-sub text-ink-2">
        Food values come from the USDA National Nutrient Database, release 28 ({NUTRIENTS.length} nutrients). Daily values are the FDA's for
        adults. Weights go up when you hit the top of the rep range on every set. This is not medical advice.
      </p>
    </>
  )
}
