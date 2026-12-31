// Postgres over HTTPS, one statement at a time, the way Neon's own driver does it. No package needed.
/** Uses a login that can only read and write rows, not the owner's. */
export function database(env) {
  const at = new URL(env.DATABASE_URL)
  at.username = env.DB_USER
  at.password = env.DB_PASSWORD
  const address = `https://${at.hostname.replace(/^[^.]+\./, 'api.')}/sql`

  return async function query(text, values = []) {
    const params = values.map((v) => (Buffer.isBuffer(v) ? `\\x${v.toString('hex')}` : v))
    const r = await fetch(address, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'neon-connection-string': at.href },
      body: JSON.stringify({ query: text, params }),
      signal: AbortSignal.timeout(15_000),
    })
    const body = await r.json().catch(() => ({}))
    if (!r.ok) throw Object.assign(new Error(`database said ${r.status}`), { code: body.code })
    return body.rows.map((row) =>
      'data' in row && typeof row.data === 'string' ? { ...row, data: Buffer.from(row.data.slice(2), 'hex') } : row,
    )
  }
}
