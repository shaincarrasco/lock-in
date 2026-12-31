import { Camera, Image as ImageIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { analyze, getKey, readPasted, SHARE_PROMPT, shrink, type Meal, type MealItem } from '../../lib/foodphoto.ts'
import type { Day } from '../../lib/dates.ts'
import { timesPortion } from '../../lib/portion.ts'
import { calories, total } from '../../data/nutrients.ts'
import { cn } from '../../ui/cn.ts'
import { Button, Field, Note } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { KeyForm } from '../settings/KeyForm.tsx'
import { addMeal } from './actions.ts'
import { MacroLine } from './PortionSheet.tsx'

type Step =
  | { at: 'start' }
  | { at: 'reading'; photo: string }
  | { at: 'review'; meal: Meal; photo: string | null }
  | { at: 'failed'; why: string; jpeg: string; photo: string }

export function PhotoSheet({ open, day, onClose }: { open: boolean; day: Day; onClose: () => void }) {
  return open ? <Body day={day} onClose={onClose} /> : null
}
const TITLE = { start: 'Snap your food', reading: 'Reading your photo', review: 'Look right?', failed: 'That did not work' }

function Body({ day, onClose }: { day: Day; onClose: () => void }) {
  const [step, setStep] = useState<Step>({ at: 'start' })
  const [key, setKeyState] = useState(getKey)
  const [viaApp, setViaApp] = useState(false)
  const [hint, setHint] = useState('')
  const [pasted, setPasted] = useState('')
  const [error, setError] = useState('')
  const job = useRef<AbortController>(undefined)
  const url = useRef<string>(undefined)
  useEffect(
    () => () => {
      job.current?.abort()
      if (url.current) URL.revokeObjectURL(url.current)
    },
    [],
  )

  const start = () => {
    job.current?.abort()
    return (job.current = new AbortController())
  }
  const run = async (jpeg: string, photo: string, c = start()) => {
    setStep({ at: 'reading', photo })
    try {
      const meal = await analyze(jpeg, hint, c.signal)
      if (!c.signal.aborted) setStep({ at: 'review', meal, photo })
    } catch (e) {
      if (!c.signal.aborted) setStep({ at: 'failed', why: e instanceof Error ? e.message : 'Something went wrong.', jpeg, photo })
    }
  }
  const pick = async (file: File | undefined) => {
    if (!file) return
    setError('')
    const c = start()
    try {
      const jpeg = await shrink(file)
      // Closed while the photo was being shrunk: send nothing.
      if (c.signal.aborted) return
      if (url.current) URL.revokeObjectURL(url.current)
      url.current = URL.createObjectURL(file)
      await run(jpeg, url.current, c)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That photo could not be opened.')
    }
  }
  const input = (capture: boolean) => (
    <input
      type="file"
      accept="image/*"
      {...(capture && { capture: 'environment' as const })}
      className="absolute inset-0 cursor-pointer opacity-0"
      aria-label={capture ? 'Take a photo' : 'Choose a photo'}
      onChange={(e) => {
        void pick(e.target.files?.[0])
        e.target.value = ''
      }}
    />
  )

  return (
    <Sheet
      open
      onClose={onClose}
      title={TITLE[step.at]}
      {...(step.at === 'start' && { hint: 'A plate, a snack, or the nutrition label on the back.' })}
    >
      {step.at === 'start' && key && !viaApp && (
        <div className="flex flex-col gap-4">
          <div className="tap relative flex h-44 flex-col items-center justify-center gap-2 rounded-card bg-rope text-on-rope focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-rope-ink">
            <Camera size={36} aria-hidden />
            <span className="text-title font-bold">Take a photo</span>
            {input(true)}
          </div>
          <div className="tap relative flex h-13 items-center justify-center gap-2 rounded-control bg-sunken font-semibold focus-within:outline-3 focus-within:outline-rope-ink">
            <ImageIcon size={19} aria-hidden />
            Choose from your photos{input(false)}
          </div>
          <Field
            label="Anything it can't see? (optional)"
            placeholder="Cooked in butter, oat milk"
            value={hint}
            maxLength={200}
            onChange={(e) => setHint(e.target.value)}
          />
          {error && <Note tone="bad">{error}</Note>}
        </div>
      )}
      {step.at === 'start' && !key && !viaApp && (
        <div className="flex flex-col gap-4">
          <p className="text-ink-2">Claude reads the photo. Pick how to connect it.</p>
          <Button onClick={() => setViaApp(true)}>Use my Claude app</Button>
          <details className="rounded-card bg-surface px-4">
            <summary className="flex min-h-13 items-center font-semibold">One-tap photos with an API key</summary>
            <div className="pb-4">
              <KeyForm onSaved={() => setKeyState(getKey())} />
            </div>
          </details>
        </div>
      )}
      {step.at === 'start' && viaApp && (
        <div className="flex flex-col gap-4">
          <ol className="list-decimal space-y-2 pl-5 text-ink-2">
            <li>Copy the question.</li>
            <li>In the Claude app, attach your photo, paste, and send.</li>
            <li>Copy the whole answer and paste it here.</li>
          </ol>
          <Button
            look="soft"
            onClick={(e) => {
              const b = e.currentTarget
              void navigator.clipboard.writeText(SHARE_PROMPT).then(
                () => (b.textContent = 'Copied'),
                () => setError('Copying is blocked here. Allow it and try again.'),
              )
            }}
          >
            Copy the question
          </Button>
          <div>
            <label htmlFor="answer" className="mb-1.5 block text-sub font-semibold">
              Claude's answer
            </label>
            <textarea
              id="answer"
              rows={4}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              className="w-full rounded-control border border-line bg-surface p-3.5"
            />
          </div>
          {error && <Note tone="bad">{error}</Note>}
          <Button
            disabled={!pasted.trim()}
            onClick={() => {
              try {
                setError('')
                setStep({ at: 'review', meal: readPasted(pasted), photo: null })
              } catch (e) {
                setError((e as Error).message)
              }
            }}
          >
            Read it
          </Button>
          <Button look="plain" onClick={() => setViaApp(false)}>
            Back
          </Button>
        </div>
      )}
      {step.at === 'reading' && (
        <div aria-busy="true">
          <img src={step.photo} alt="Your food" className="h-52 w-full rounded-card object-cover" />
          <p role="status" className="mt-4 font-semibold">
            Finding each food and its size
          </p>
          <div className="mt-3 space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-card bg-sunken" style={{ animationDelay: `${i * 140}ms` }} />
            ))}
          </div>
        </div>
      )}
      {step.at === 'failed' && (
        <div className="flex flex-col gap-3">
          <img src={step.photo} alt="Your food" className="h-40 w-full rounded-card object-cover" />
          <Note tone="bad">{step.why}</Note>
          <Button onClick={() => void run(step.jpeg, step.photo)}>Try again</Button>
          <Button look="soft" onClick={() => setStep({ at: 'start' })}>
            Use another photo
          </Button>
        </div>
      )}
      {step.at === 'review' && (
        <Review
          meal={step.meal}
          photo={step.photo}
          onAgain={() => setStep({ at: 'start' })}
          onAdd={(items) => {
            addMeal(day, items)
            onClose()
          }}
        />
      )}
    </Sheet>
  )
}

const SURE = { high: null, medium: 'Portion is a guess', low: 'Not sure about this one' }
function Review({
  meal,
  photo,
  onAdd,
  onAgain,
}: {
  meal: Meal
  photo: string | null
  onAdd: (i: MealItem[]) => void
  onAgain: () => void
}) {
  const [items, setItems] = useState(() => meal.items.map((item) => ({ item, times: 1, keep: true })))
  const kept = items
    .filter((x) => x.keep)
    .map(({ item, times }) => ({
      ...item,
      grams: item.grams * times,
      portion: timesPortion(item.portion, times),
      amounts: item.amounts.map((v) => (v === null ? null : v * times)),
    }))
  const set = (i: number, c: Partial<(typeof items)[number]>) => setItems((xs) => xs.map((x, k) => (k === i ? { ...x, ...c } : x)))
  if (!items.length)
    return (
      <div className="flex flex-col gap-3">
        <Note>{meal.note || 'No food found in this photo.'}</Note>
        <Button onClick={onAgain}>Try another photo</Button>
      </div>
    )
  return (
    <div className="flex flex-col gap-4">
      {photo && <img src={photo} alt="Your food" className="h-40 w-full rounded-card object-cover" />}
      <MacroLine amounts={total(kept.map((k) => k.amounts)).sum} />
      <ul className="space-y-2">
        {items.map(({ item, times, keep }, i) => (
          <li key={i} className={cn('rounded-card bg-surface p-4', !keep && 'opacity-55')}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{item.name}</p>
                <p className="text-sub text-ink-2">
                  {item.portion}, about {Math.round(item.grams * times)} g, {calories(item.amounts, times)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => set(i, { keep: !keep })}
                className="tap -mt-2 -mr-2 min-h-11 rounded-control px-2 text-sub font-semibold text-rope-ink"
              >
                {keep ? 'Remove' : 'Keep'}
              </button>
            </div>
            {keep && (
              <div className="mt-2.5 flex gap-2" role="radiogroup" aria-label={`How much ${item.name}`}>
                {[0.5, 1, 1.5, 2].map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={t === times}
                    onClick={() => set(i, { times: t })}
                    className={cn('tap h-11 flex-1 rounded-control font-semibold', t === times ? 'bg-rope text-on-rope' : 'bg-sunken')}
                  >
                    {t === 0.5 ? '½' : t === 1.5 ? '1½' : t}×
                  </button>
                ))}
              </div>
            )}
            {SURE[item.confidence] && <p className="mt-2 text-sub text-ink-2">{SURE[item.confidence]}</p>}
          </li>
        ))}
      </ul>
      <p className="text-sub text-ink-2">{meal.note} Photo numbers are estimates. A label or a scale is exact.</p>
      <Button disabled={!kept.length} onClick={() => onAdd(kept)}>
        Add {kept.length === 1 ? '1 food' : `${kept.length} foods`}
      </Button>
    </div>
  )
}
