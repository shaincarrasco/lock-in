import { describe, expect, it } from 'vitest'
import { parseQuick } from '../../src/lib/quicklog.ts'
import { typeDigit } from '../../src/lib/reps.ts'

it.each([
  ['', '8', { value: '8', commit: 'now' }],
  ['', '1', { value: '1', commit: 'wait' }],
  ['1', '2', { value: '12', commit: 'now' }],
  ['2', '0', { value: '20', commit: 'now' }],
  ['', '0', { value: '', commit: 'none' }],
])('typing %j then %s', (a, b, out) => expect(typeDigit(a, b)).toEqual(out))

describe('quick log', () => {
  it.each([
    ['water 16oz', { kind: 'water', oz: 16 }],
    ['16 oz water', { kind: 'water', oz: 16 }],
    ['water 500ml', { kind: 'water', oz: 17 }],
    ['drank 2 cups', { kind: 'water', oz: 16 }],
    ['slept 7.5', { kind: 'sleep', hours: 7.5 }],
    ['sleep 7h30', { kind: 'sleep', hours: 7.5 }],
    ['Weight 172.4', { kind: 'weight', lb: 172.4 }],
    ['weight 80 kg', { kind: 'weight', lb: 176.4 }],
    ['mood 4', { kind: 'mood', value: 4 }],
    ['Read 30m', { kind: 'note', text: 'Read', minutes: 30 }],
    ['Walked the lake for 1.5 hours', { kind: 'note', text: 'Walked the lake', minutes: 90 }],
    ['Called mom', { kind: 'note', text: 'Called mom' }],
    ['weight 1720', { kind: 'note', text: 'weight 1720' }],
    ['slept badly', { kind: 'note', text: 'slept badly' }],
  ])('%s', (text, out) => expect(parseQuick(text)).toEqual(out))
  it('ignores blank lines', () => expect(parseQuick('  ')).toBeNull())
})
