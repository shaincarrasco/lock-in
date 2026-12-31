/**
 * Locks a reminder on this phone so only this phone can read it (RFC 8291, aes128gcm).
 * The sender passes on sealed messages and never learns what they say.
 */
type Bytes = Uint8Array<ArrayBuffer>
const text = new TextEncoder()
export const toB64 = (b: Uint8Array): string =>
  btoa(String.fromCharCode(...b))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
export const fromB64 = (s: string): Bytes => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const join = (...parts: Uint8Array[]): Bytes => {
  const out = new Uint8Array(parts.reduce((t, p) => t + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}
async function hkdf(secret: Bytes, salt: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}
const CURVE = { name: 'ECDH', namedCurve: 'P-256' }

export async function seal(
  message: string,
  phone: { p256dh: string; auth: string },
  // Only tests pass these, to compare with the published example.
  fixed?: { keys: CryptoKeyPair; salt: Bytes },
): Promise<string> {
  const theirs = fromB64(phone.p256dh)
  const mine = fixed?.keys ?? (await crypto.subtle.generateKey(CURVE, true, ['deriveBits']))
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16))
  const publicKey = new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey))
  const peer = await crypto.subtle.importKey('raw', theirs, CURVE, false, [])
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: peer }, mine.privateKey, 256))
  const secret = await hkdf(shared, fromB64(phone.auth), join(text.encode('WebPush: info\0'), theirs, publicKey), 32)
  const key = await hkdf(secret, salt, text.encode('Content-Encoding: aes128gcm\0'), 16)
  const iv = await hkdf(secret, salt, text.encode('Content-Encoding: nonce\0'), 12)
  const aes = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt'])
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, join(text.encode(message), new Uint8Array([2]))))
  return toB64(join(salt, new Uint8Array([0, 0, 16, 0, publicKey.length]), publicKey, body))
}
