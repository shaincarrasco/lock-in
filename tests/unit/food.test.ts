import { expect, it } from 'vitest'
import { NUTRIENTS, PROTEIN, scale, total } from '../../src/data/nutrients.ts'
import { COMMON, search } from '../../src/lib/foods.ts'
import { readPasted, SHARE_PROMPT } from '../../src/lib/foodphoto.ts'

it('has one value per nutrient for every common food', () => {
  for (const f of COMMON) expect(f.per100, f.name).toHaveLength(NUTRIENTS.length)
})
it('finds foods by name or nickname, best match first', () => {
  expect(search(COMMON, 'chick br')[0]!.name).toBe('Chicken breast, cooked')
  expect(search(COMMON, 'soda')[0]!.name).toBe('Cola')
  expect(search(COMMON, 'zzz')).toEqual([])
})
it('scales portions and keeps unknown values unknown', () => {
  const chicken = COMMON.find((f) => f.name.startsWith('Chicken breast'))!
  expect(scale(chicken.per100, 170)[PROTEIN]).toBeCloseTo(52.7, 0)
  const t = total([
    [100, null],
    [50, 5],
  ])
  expect([t.sum[0], t.sum[1], t.known[1]]).toEqual([150, 5, 1])
})
it('reads a pasted reply with text around it', () => {
  const json = SHARE_PROMPT.slice(SHARE_PROMPT.lastIndexOf('\n') + 1)
    .replace('"name":""', '"name":"Rice"')
    .replace('"grams":0', '"grams":150')
  expect(readPasted(`Here you go:\n\`\`\`json\n${json}\n\`\`\``).items[0]).toMatchObject({ name: 'Rice', grams: 150 })
  expect(() => readPasted('no')).toThrow('could not be read')
})
