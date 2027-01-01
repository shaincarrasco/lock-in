// The reminder sender: a Neon Function with one private bucket. A trigger calls it every minute.
// It holds a push address, a list of minutes, and messages only the phone can open.
// Under /account/ it also keeps accounts, in Postgres. See accounts.mjs.
import { createHash, createHmac, createPrivateKey, sign, timingSafeEqual } from 'node:crypto'
import { accounts } from './accounts.mjs'
import { database } from './database.mjs'

const env = process.env
const b64 = (x) => Buffer.from(x).toString('base64url')
const hash = (x) => createHash('sha256').update(x).digest('hex')
const mac = (k, x) => createHmac('sha256', k).update(x).digest()

/** One signed S3 request (AWS Signature Version 4) for the single file this keeps. */
async function store(method, body = '') {
  const url = new URL(`${env.AWS_ENDPOINT_URL_S3.replace(/\/$/, '')}/reminders/plan.json`)
  const time = new Date().toISOString().replace(/[-:]|\.\d+/g, '')
  const day = time.slice(0, 8)
  const names = 'host;x-amz-content-sha256;x-amz-date'
  const head = `host:${url.host}\nx-amz-content-sha256:${hash(body)}\nx-amz-date:${time}\n`
  const scope = `${day}/${env.AWS_REGION}/s3/aws4_request`
  const text = `AWS4-HMAC-SHA256\n${time}\n${scope}\n${hash(`${method}\n${url.pathname}\n\n${head}\n${names}\n${hash(body)}`)}`
  const key = [day, env.AWS_REGION, 's3', 'aws4_request'].reduce(mac, `AWS4${env.AWS_SECRET_ACCESS_KEY}`)
  const signature = createHmac('sha256', key).update(text).digest('hex')
  const r = await fetch(url, {
    method,
    headers: {
      'x-amz-date': time,
      'x-amz-content-sha256': hash(body),
      authorization: `AWS4-HMAC-SHA256 Credential=${env.AWS_ACCESS_KEY_ID}/${scope}, SignedHeaders=${names}, Signature=${signature}`,
    },
    ...(method === 'PUT' && { body }),
  })
  if (r.status === 404) return null
  if (!r.ok) throw new Error(`storage ${method} ${r.status}`)
  return r.text()
}

async function push(endpoint, message) {
  const claims = [
    { typ: 'JWT', alg: 'ES256' },
    { aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: env.APP_URL },
  ]
  const data = claims.map((x) => b64(JSON.stringify(x))).join('.')
  const key = createPrivateKey({ key: JSON.parse(env.VAPID_JWK), format: 'jwk' })
  const jwt = `${data}.${b64(sign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' }))}`
  const r = await fetch(endpoint, {
    method: 'POST',
    headers: {
      ttl: '240',
      urgency: 'high',
      'content-encoding': 'aes128gcm',
      'content-type': 'application/octet-stream',
      authorization: `vapid t=${jwt}, k=${env.VAPID_PUBLIC}`,
    },
    body: Buffer.from(message, 'base64url'),
  })
  // oxlint-disable-next-line no-console -- the only way to see what happened
  console.log(`push ${r.status} ${r.ok ? '' : (await r.text()).slice(0, 200)}`)
  // The phone took back its permission, so forget it.
  if (r.status === 404 || r.status === 410) await store('DELETE')
  return r.status
}

const PUSH = /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com)\//
const good = (p) =>
  PUSH.test(p?.endpoint) &&
  Array.isArray(p.messages) &&
  p.messages.every((m) => typeof m === 'string' && m.length < 5500) &&
  Array.isArray(p.times) &&
  p.times.every((t) => Array.isArray(t) && Number.isInteger(t[0]) && p.messages[t[1]])

let handle
/** Set up on the first call, so a problem here can never stop the reminders. */
function account() {
  handle ??= accounts({ query: database(env), env })
  return handle
}
/** The website, the copy on a Mac, and the page inside the iPhone app. */
const ORIGINS = [new URL(env.APP_URL).origin, 'http://localhost:4317', 'lock-app://localhost']

/** What the iPhone asks when Instagram opens. One word back. Anything broken says open. */
async function onGate(request, key) {
  const said = (word) =>
    new Response(word, { headers: { 'content-type': 'text/plain', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } })
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? ''
    return said((await account()('ask', { key }, { token: '', ip })).body.now ?? 'open')
  } catch (e) {
    // oxlint-disable-next-line no-console -- the only way to see what happened
    console.error(`gate: ${e.message}`)
    return said('open')
  }
}

async function onAccount(request, name) {
  const origin = request.headers.get('origin')
  const headers = {
    'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
    'access-control-allow-methods': 'POST',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-max-age': '86400',
    'cache-control': 'no-store',
    vary: 'origin',
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  const answer = (status, body) => Response.json(body, { status, headers })
  if (request.method !== 'POST') return answer(405, { error: 'unknown' })
  if (Number(request.headers.get('content-length')) > 2_100_000) return answer(413, { error: 'too-big' })
  try {
    const body = JSON.parse(await request.text())
    const token = /^Bearer (\S{20,100})$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? ''
    // The platform adds the caller's address last. Anything before it was written by the caller.
    const ip = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? ''
    const r = await account()(name, body, { token, ip })
    return answer(r.status, r.body)
  } catch (e) {
    if (e instanceof SyntaxError) return answer(400, { error: 'bad-data' })
    // oxlint-disable-next-line no-console -- the only way to see what happened
    console.error(`account: ${e.message}`)
    return answer(500, { error: 'broken' })
  }
}

export default {
  async fetch(request) {
    const path = new URL(request.url).pathname
    if (request.method === 'GET' && path.startsWith('/gate/')) return onGate(request, path.slice(6))
    if (path.startsWith('/account/')) return onAccount(request, path.slice(9))
    const headers = {
      'access-control-allow-origin': new URL(env.APP_URL).origin,
      'access-control-allow-methods': 'PUT, DELETE',
      'access-control-allow-headers': 'authorization, content-type',
      'access-control-max-age': '86400',
      vary: 'origin',
    }
    const answer = (status, body = {}) => Response.json(body, { status, headers })
    try {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
      if (request.method === 'POST') {
        // Neon removes this header from outside calls, so having it means its own clock is calling.
        if (!request.headers.get('x-neon-trigger-invocation-id')) return answer(401)
        const { data } = await request.json()
        const plan = JSON.parse((await store('GET')) ?? 'null')
        const minute = Math.floor(Date.parse(data.scheduled_at) / 60000)
        const due = plan?.times.find((t) => t[0] === minute)
        return answer(200, { sent: due ? await push(plan.endpoint, plan.messages[due[1]]) : 0 })
      }
      const given = Buffer.from(hash(request.headers.get('authorization') ?? ''))
      if (!timingSafeEqual(given, Buffer.from(hash(`Bearer ${env.SECRET}`)))) return answer(401)
      if (request.method === 'DELETE') {
        await store('DELETE')
        return answer(200)
      }
      if (request.method !== 'PUT') return answer(405)
      const text = await request.text()
      const plan = text.length < 300000 ? JSON.parse(text) : null
      if (!good(plan)) return answer(400)
      const { endpoint, messages, times } = plan
      await store('PUT', JSON.stringify({ endpoint, messages, times }))
      if (typeof plan.now === 'string') {
        const status = await push(endpoint, plan.now)
        if (status >= 300) return answer(502, { push: status })
      }
      return answer(200)
    } catch (e) {
      // oxlint-disable-next-line no-console -- the only way to see what happened
      console.error(e.message)
      return answer(500)
    }
  },
}
