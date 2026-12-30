import { describe, expect, it } from 'vitest'
import { androidMessage, checkAndroid } from './android'
import { decode, encode, makeWebKeys, seal, sign } from './webpush'

const EC = { name: 'ECDH', namedCurve: 'P-256' }
const jwk = (pub: string, d?: string): JsonWebKey => {
  const raw = decode(pub)
  return { kty: 'EC', crv: 'P-256', x: encode(raw.slice(1, 33)), y: encode(raw.slice(33)), ...(d && { d }) }
}

describe('web push', () => {
  it('seals a message exactly like the example in RFC 8291', async () => {
    const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'
    const pair = {
      publicKey: await crypto.subtle.importKey('jwk', jwk(pub), EC, true, []),
      privateKey: await crypto.subtle.importKey('jwk', jwk(pub, 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'), EC, false, ['deriveBits']),
    }
    const sealed = await seal('When I grow up, I want to be a watermelon',
      'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', { pair, salt: decode('DGv6ra1nlYgDCS1FRnbzlw') })
    expect(encode(sealed)).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN')
  })

  it('signs for one push service, with a key the browser knows', async () => {
    const keys = await makeWebKeys()
    const header = await sign('https://fcm.googleapis.com/fcm/send/abc', keys, 'https://example.com', 1_800_000_000_000)
    const [, token, k] = /^vapid t=(.+), k=(.+)$/.exec(header)!
    const [head, body, signature] = token!.split('.')
    expect(k).toBe(keys.public)
    expect(JSON.parse(atob(body!))).toEqual({ aud: 'https://fcm.googleapis.com', exp: 1_800_043_200, sub: 'https://example.com' })
    const verify = await crypto.subtle.importKey('jwk', jwk(keys.public), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, verify, decode(signature!), new TextEncoder().encode(`${head}.${body}`))).toBe(true)
  })
})

it('an Android nudge says only what the database wrote, and where to go', () => {
  const { message } = androidMessage({ address: 'token', title: 'Ben has answered', body: 'Answer to open it.', path: '/today', tag: 't', channel: 'partner' })
  expect(message.notification).toEqual({ title: 'Ben has answered', body: 'Answer to open it.' })
  expect(message.data).toEqual({ path: '/today' })
  expect(message.android.notification.channel_id).toBe('partner')
})

it('says what is wrong with the Firebase secret, and never what is in it', async () => {
  expect(await checkAndroid(undefined)).toBe('no secret')
  expect(await checkAndroid('-----BEGIN PRIVATE KEY-----')).toBe('the secret is not the whole file')
  expect(await checkAndroid('{"project_info":{}}')).toBe('the secret is not a service account')
  expect(await checkAndroid(JSON.stringify({ project_id: 'p', client_email: 'someone', private_key: 'half a key' }))).toBe('p: the private key cannot be read')
})
