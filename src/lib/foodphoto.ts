import { z } from 'zod'
import { NUTRIENTS, type Amounts } from '../data/nutrients.ts'

export const MODEL = 'claude-opus-5-6'
const KEY = 'lock-in-claude-key'

/** The key lives in its own slot on this device and is never part of a backup. */
export const getKey = (): string => localStorage.getItem(KEY) ?? ''
export const setKey = (k: string): void => (k ? localStorage.setItem(KEY, k.trim()) : localStorage.removeItem(KEY))

export const MealSchema = z.object({
  items: z.array(
    z.object({
      name: z.string(),
      portion: z.string(),
      grams: z.number(),
      confidence: z.enum(['high', 'medium', 'low']),
      nutrients: z.object(
        Object.fromEntries(NUTRIENTS.map((n) => [n.key, z.number().nullable()])) as Record<string, z.ZodNullable<z.ZodNumber>>,
      ),
    }),
  ),
  note: z.string(),
})
export type MealItem = { name: string; portion: string; grams: number; confidence: 'high' | 'medium' | 'low'; amounts: Amounts }
export type Meal = { items: MealItem[]; note: string }

export const PROMPT = [
  'Estimate the nutrition in this photo.',
  'If it shows a nutrition or supplement label, copy the label values for one serving exactly and use "high" confidence.',
  'Otherwise list each separate food or drink once. Judge the portion from plates, cutlery and hands in the frame, count cooking oil and sauces, and use USDA values for foods as eaten.',
  'Give the nutrients for the whole portion shown, not per 100 g. Use 0 only when there really is none. Use null for anything a label does not list or you cannot tell.',
  `Units: ${NUTRIENTS.map((n) => `${n.key} ${n.unit}`).join(', ')}.`,
  'Set "confidence" by how sure you are of the food and its size. In "note", say in one short sentence what would change the numbers most, or leave it empty.',
  'If there is no food or label, return no items and say so in "note".',
].join('\n')

/** For people using the Claude app instead of a key. */
export const SHARE_PROMPT = `${PROMPT}\n\nReply with only JSON in this shape:\n{"items":[{"name":"","portion":"","grams":0,"confidence":"medium","nutrients":{${NUTRIENTS.map((n) => `"${n.key}":null`).join(',')}}}],"note":""}`

export const toMeal = (m: z.infer<typeof MealSchema>): Meal => ({
  note: m.note.slice(0, 300),
  items: m.items.slice(0, 30).map((i) => ({
    name: i.name.slice(0, 120) || 'Food',
    portion: i.portion.slice(0, 80),
    grams: Math.max(0, i.grams),
    confidence: i.confidence,
    amounts: NUTRIENTS.map((n) => {
      const v = i.nutrients[n.key]
      return typeof v === 'number' ? Math.max(0, v) : null
    }),
  })),
})

export function readPasted(text: string): Meal {
  const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)
  try {
    const data = JSON.parse(json) as { note?: string; items: { nutrients: object }[] }
    const blank = Object.fromEntries(NUTRIENTS.map((n) => [n.key, null]))
    return toMeal(
      MealSchema.parse({ note: '', ...data, items: data.items.map((i) => ({ ...i, nutrients: { ...blank, ...i.nutrients } })) }),
    )
  } catch {
    throw new Error('That reply could not be read. Copy the whole answer from Claude, including both curly brackets.')
  }
}

/** Shrinks the photo and drops its location data before it leaves the phone. */
export async function shrink(file: Blob, max = 1280): Promise<string> {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('That photo could not be opened. Try taking it again.')
  })
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k)
  c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  img.close()
  return c.toDataURL('image/jpeg', 0.82).split(',')[1]!
}

export async function analyze(jpeg: string, hint: string, signal: AbortSignal): Promise<Meal> {
  const [{ default: Anthropic }, { betaZodOutputFormat }] = await Promise.all([
    import('@anthropic-ai/sdk'),
    import('@anthropic-ai/sdk/helpers/beta/zod'),
  ])
  // Safe here because the key belongs to the person holding the phone and never leaves it, except to Anthropic.
  const client = new Anthropic({ apiKey: getKey(), dangerouslyAllowBrowser: true, timeout: 90_000, maxRetries: 1 })
  try {
    const res = await client.beta.messages.parse(
      {
        model: MODEL,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpeg } },
              { type: 'text', text: hint ? `${PROMPT}\n\nThe person adds: ${hint}` : PROMPT },
            ],
          },
        ],
        output_config: { effort: 'medium', format: betaZodOutputFormat(MealSchema) },
      },
      { signal },
    )
    if (res.stop_reason !== 'end_turn' || !res.parsed_output) throw new Error('Claude could not finish reading this photo. Try again.')
    return toMeal(res.parsed_output)
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError)
      throw new Error('Anthropic did not accept your key. Check it in Settings.', { cause: e })
    if (e instanceof Anthropic.PermissionDeniedError)
      throw new Error('Your key is not allowed to use this model. Check it in the Claude Console.', { cause: e })
    if (e instanceof Anthropic.RateLimitError) throw new Error('Too many photos at once. Wait a minute and try again.', { cause: e })
    if (e instanceof Anthropic.BadRequestError)
      throw new Error('Anthropic turned the request down. Check that your account has credit.', { cause: e })
    if (e instanceof Anthropic.APIConnectionError)
      throw new Error('No connection. Search for the food instead, or try again when you are online.', { cause: e })
    if (e instanceof Anthropic.APIError) throw new Error('Anthropic is having trouble. Try again in a minute.', { cause: e })
    throw e
  }
}
