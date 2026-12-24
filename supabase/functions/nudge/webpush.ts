// Web Push without a library: the message is sealed for one browser (RFC 8291) and signed as coming from us (RFC 8292).
// The push service in between can see neither the words nor who they are for.

type Bytes = Uint8Array<ArrayBuffer>
export interface WebKeys { public: string; private: JsonWebKey }

const text = new TextEncoder()
export const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const decode = (s: string): Bytes => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const join = (...parts: Uint8Array[]): Bytes => {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) { all.set(p, at); at += p.length }
  return all
}

const EC = { namedCurve: 'P-256' }

/** The key pair every browser signs up to. Made once, and kept in the database. */
export async function makeWebKeys(): Promise<WebKeys> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', ...EC }, true, ['sign', 'verify'])
  return { public: encode(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))), private: await crypto.subtle.exportKey('jwk', pair.privateKey) }
}

async function derive(secret: Bytes, salt: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}

/** `key` and `auth` come from the browser. `fixed` is for the test, which checks the example in the standard. */
export async function seal(message: string, key: string, auth: string, fixed?: { pair: CryptoKeyPair; salt: Bytes }): Promise<Bytes> {
  const pair = fixed?.pair ?? await crypto.subtle.generateKey({ name: 'ECDH', ...EC }, false, ['deriveBits'])
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16))
  const theirs = decode(key)
  const ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  const theirKey = await crypto.subtle.importKey('raw', theirs, { name: 'ECDH', ...EC }, false, [])
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey }, pair.privateKey, 256))
  const secret = await derive(shared, decode(auth), join(text.encode('WebPush: info\0'), theirs, ours), 32)
  const [aes, nonce] = await Promise.all([derive(secret, salt, text.encode('Content-Encoding: aes128gcm\0'), 16), derive(secret, salt, text.encode('Content-Encoding: nonce\0'), 12)])
  const cipher = await crypto.subtle.importKey('raw', aes, 'AES-GCM', false, ['encrypt'])
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, cipher, join(text.encode(message), new Uint8Array([2]))))
  return join(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, sealed)
}

/** Proves to one push service that the message is ours. `contact` is where its people can find us. */
export async function sign(address: string, keys: WebKeys, contact: string, now = Date.now()): Promise<string> {
  const part = (v: unknown) => encode(text.encode(JSON.stringify(v)))
  const claims = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(address).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: contact })}`
  const key = await crypto.subtle.importKey('jwk', keys.private, { name: 'ECDSA', ...EC }, false, ['sign'])
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text.encode(claims))
  return `vapid t=${claims}.${encode(new Uint8Array(signature))}, k=${keys.public}`
}
