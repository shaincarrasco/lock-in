import { generateKeyPairSync, verify } from 'node:crypto'
import { beforeEach, expect, it, vi } from 'vitest'

const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' })
Object.assign(process.env, {
  AWS_ENDPOINT_URL_S3: 'https://store.example',
  AWS_REGION: 'us-east-2',
  AWS_ACCESS_KEY_ID: 'id',
  AWS_SECRET_ACCESS_KEY: 'key',
  APP_URL: 'https://app.example/lock-in/',
  SECRET: 'right',
  VAPID_JWK: JSON.stringify(pair.privateKey.export({ format: 'jwk' })),
  VAPID_PUBLIC: 'public',
})
// @ts-expect-error plain JavaScript, deployed as it is
const { default: sender } = (await import('../../sender/index.mjs')) as { default: { fetch: (r: Request) => Promise<Response> } }

let file: string | null
let pushes: { url: string; headers: Record<string, string>; body: Buffer }[]
let answer = 201
beforeEach(() => {
  file = null
  pushes = []
  answer = 201
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.stubGlobal('fetch', (url: URL | string, o: { method: string; headers: Record<string, string>; body?: string & Buffer }) => {
    if (String(url).startsWith('https://store.example/reminders/plan.json')) {
      if (o.method === 'PUT') file = o.body!
      if (o.method === 'DELETE') file = null
      return Promise.resolve(file === null && o.method === 'GET' ? new Response('', { status: 404 }) : new Response(file))
    }
    pushes.push({ url: String(url), headers: o.headers, body: o.body! })
    return Promise.resolve(new Response('', { status: answer }))
  })
})
const plan = { endpoint: 'https://web.push.apple.com/abc', messages: ['aGk'], times: [[29000000, 0]] }
const put = (body: unknown, secret = 'right') =>
  sender.fetch(new Request('https://s/', { method: 'PUT', headers: { authorization: `Bearer ${secret}` }, body: JSON.stringify(body) }))
const tick = (minute: number, headers: Record<string, string> = { 'x-neon-trigger-invocation-id': '1' }) =>
  sender.fetch(
    new Request('https://s/', {
      method: 'POST',
      headers,
      body: JSON.stringify({ data: { scheduled_at: new Date(minute * 60_000).toISOString() } }),
    }),
  )

it('refuses anyone without the password, and calls that are not from its own clock', async () => {
  expect((await put(plan, 'wrong')).status).toBe(401)
  expect((await tick(29000000, {})).status).toBe(401)
  expect(file).toBeNull()
})
it('only accepts real push services', async () => {
  for (const endpoint of [
    'http://web.push.apple.com/a',
    'https://evil.example/',
    'https://169.254.169.254/',
    'https://evilpush.apple.com.example/',
  ])
    expect((await put({ ...plan, endpoint })).status).toBe(400)
  expect((await put({ ...plan, times: [[1, 5]] })).status).toBe(400)
})
it('sends what is due in its minute and nothing in the next', async () => {
  expect((await put(plan)).status).toBe(200)
  await tick(29000001)
  expect(pushes).toEqual([])
  await tick(29000000)
  expect(pushes).toHaveLength(1)
  expect(pushes[0]!.body.toString()).toBe('hi')
  const jwt = /^vapid t=([^,]+), k=public$/.exec(pushes[0]!.headers.authorization!)![1]!
  const [head, claims, signature] = jwt.split('.')
  expect(JSON.parse(Buffer.from(claims!, 'base64url').toString()).aud).toBe('https://web.push.apple.com')
  expect(
    verify(
      'sha256',
      Buffer.from(`${head}.${claims}`),
      { key: pair.publicKey, dsaEncoding: 'ieee-p1363' },
      Buffer.from(signature!, 'base64url'),
    ),
  ).toBe(true)
})
it('forgets the phone when it takes permission back, or when asked', async () => {
  await put(plan)
  answer = 410
  await tick(29000000)
  expect(file).toBeNull()
  answer = 201
  await put(plan)
  await sender.fetch(new Request('https://s/', { method: 'DELETE', headers: { authorization: 'Bearer right' } }))
  expect(file).toBeNull()
})
it('can send one right away', async () => {
  expect((await put({ ...plan, now: 'aGk' })).status).toBe(200)
  expect(pushes).toHaveLength(1)
  expect(file).not.toContain('now')
})
