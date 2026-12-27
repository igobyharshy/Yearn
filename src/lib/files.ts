import { useQuery } from '@tanstack/react-query'
import { supabase, toYearnError, YearnError } from './supabase'

/**
 * Photos and voice notes. A file is named, kept on this device and shown straight away; the outbox uploads it with the
 * thing it belongs to. Paths are `<couple>/<author>/<file>`, which is what the storage rules check.
 *
 * `files` holds what still has to be sent. `seen` holds what this device has shown before, so photos open at once and
 * without a connection. It keeps the newest, and nothing from a couple that has ended.
 */
const DB = 'yearn.files'
type Store = 'files' | 'seen'
interface Kept { bytes: ArrayBuffer; type: string; at?: number }
const ROOM = 80 * 1024 * 1024

async function run<T>(name: Store, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB, 2)
    request.onupgradeneeded = () => {
      for (const store of ['files', 'seen']) if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  // Another window with a newer version of the app must not be kept waiting by this one.
  db.onversionchange = () => db.close()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(name, mode)
      const request = work(tx.objectStore(name))
      tx.oncomplete = () => resolve(request.result)
      tx.onerror = tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

const find = (name: Store, path: string) => run(name, 'readonly', (s) => s.get(path)).catch(() => undefined) as Promise<Kept | undefined>
const drop = (name: Store, path: string) => run(name, 'readwrite', (s) => s.delete(path)).then(() => undefined, () => undefined)

/** Shown from memory while this window is open, so a photo you just added does not blink when it has been uploaded. */
const urls = new Map<string, string>()
const ENDINGS: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg',
}

/** Keep a file on this device until it is sent. Returns the path to save with the answer or memory. */
export async function keepFile(blob: Blob, coupleId: string, userId: string): Promise<string> {
  const type = blob.type.split(';')[0]!
  if (!ENDINGS[type]) throw new YearnError('That kind of file does not work here.', 'bad_file')
  const path = `${coupleId}/${userId}/${crypto.randomUUID()}.${ENDINGS[type]}`
  // Stored as plain bytes, because some browsers lose a Blob that is stored as it is.
  const kept: Kept = { bytes: await blob.arrayBuffer(), type }
  await run('files', 'readwrite', (s) => s.put(kept, path)).catch(() => {
    throw new YearnError('There is no room left on this device for that file.', 'no_room')
  })
  urls.set(path, URL.createObjectURL(blob))
  return path
}

/** Uploads a kept file. Safe to repeat: one that is already there is left alone. */
export async function sendFile(path: string): Promise<void> {
  const kept = await find('files', path)
  if (!kept) return // already uploaded by an earlier try, or never on this device
  const { error } = await supabase.storage.from('media').upload(path, new Blob([kept.bytes], { type: kept.type }), { contentType: kept.type, cacheControl: '31536000' })
  if (error && !/exists|duplicate/i.test(error.message)) {
    const e = error as { statusCode?: string; status?: number }
    const status = Number(e.statusCode ?? e.status ?? 0)
    if (status === 413) throw new YearnError('That file is too large to send.', 'too_large')
    if (status === 403 || status === 415 || status === 400) throw new YearnError('That file could not be sent.', 'bad_file')
    throw toYearnError(error)
  }
}

/** A file that was picked and then not used. */
export async function forgetFile(path: string) {
  release(path)
  await Promise.all([drop('files', path), drop('seen', path)])
}

/** It has arrived, so it no longer has to be sent. This device goes on showing its own copy. */
export async function fileSent(path: string) {
  const kept = await find('files', path)
  if (kept) await see(path, kept.bytes, kept.type)
  await drop('files', path)
}

/** Takes a file off this device and off the server. The database decides whether you may. */
export async function removeFile(path: string) {
  await forgetFile(path)
  const { error } = await supabase.storage.from('media').remove([path])
  if (error) throw toYearnError(error)
}

function release(path: string) {
  const url = urls.get(path)
  if (url) URL.revokeObjectURL(url)
  urls.delete(path)
}

export async function forgetAllFiles() {
  for (const path of urls.keys()) release(path)
  await Promise.all((['files', 'seen'] as const).map((name) => run(name, 'readwrite', (s) => s.clear()).catch(() => undefined)))
}

const see = (path: string, bytes: ArrayBuffer, type: string) =>
  run('seen', 'readwrite', (s) => s.put({ bytes, type, at: Date.now() } satisfies Kept, path)).then(() => undefined, () => undefined)

/**
 * Drops what this device should no longer hold: everything from another couple, what one of you has deleted since, and
 * the oldest when there is too much.
 */
export async function tidyFiles(coupleId: string | null) {
  const mine = (path: string) => !!coupleId && path.startsWith(`${coupleId}/`)
  for (const path of urls.keys()) if (!mine(path)) release(path)
  const [unsent, paths] = await Promise.all((['files', 'seen'] as const).map((name) => run(name, 'readonly', (s) => s.getAllKeys()).catch(() => []))) as [string[], string[]]
  await Promise.all([...unsent.filter((p) => !mine(p)).map((p) => drop('files', p)), ...paths.filter((p) => !mine(p)).map((p) => drop('seen', p))])
  const kept = new Set(paths.filter(mine))
  for (const folder of new Set([...kept].map((p) => p.slice(0, p.lastIndexOf('/'))))) {
    const { data } = await supabase.storage.from('media').list(folder, { limit: 1000 })
    if (!data?.length || data.length === 1000) continue // no connection, or too many to be sure
    const there = new Set(data.map((f) => `${folder}/${f.name}`))
    for (const p of kept) if (p.startsWith(`${folder}/`) && !there.has(p)) { kept.delete(p); await drop('seen', p) }
  }
  const sizes = await Promise.all([...kept].map(async (path) => { const k = await find('seen', path); return { path, at: k?.at ?? 0, size: k?.bytes.byteLength ?? 0 } }))
  let room = ROOM
  for (const f of sizes.sort((a, b) => b.at - a.at)) if ((room -= f.size) < 0) await drop('seen', f.path)
}

async function load(path: string): Promise<string> {
  const known = urls.get(path)
  if (known) return known
  let kept = await find('files', path) ?? await find('seen', path)
  if (!kept) {
    const { data, error } = await supabase.storage.from('media').download(path)
    if (error) throw toYearnError(error)
    kept = { bytes: await data.arrayBuffer(), type: data.type }
    void see(path, kept.bytes, kept.type)
  }
  const url = urls.get(path) ?? URL.createObjectURL(new Blob([kept.bytes], { type: kept.type }))
  urls.set(path, url)
  return url
}

/** An address for a photo or voice note: from this device if it has been here before, otherwise it is fetched once and kept. */
export function useFile(path: string | null | undefined) {
  const query = useQuery({
    queryKey: ['file', path?.split('/')[0], path],
    queryFn: () => load(path!),
    enabled: !!path,
    initialData: () => (path && urls.get(path)) || undefined,
    networkMode: 'always', // it may be on this device
    staleTime: Infinity,
    gcTime: 0, // the address is kept above, and must not outlive it
    refetchOnReconnect: (q) => q.state.data === undefined,
  })
  return { url: query.data ?? null, error: query.error, refetch: query.refetch }
}

/**
 * How a photo is saved. WebP takes about half the room of a JPEG that looks the same. Safari cannot write WebP, and hands
 * back a PNG many times the size without saying so, which is why the type is checked and JPEG comes second.
 */
const SAVED_AS = [['image/webp', 0.75], ['image/jpeg', 0.8]] as const

async function compress(canvas: HTMLCanvasElement): Promise<Blob | null> {
  for (const [type, quality] of SAVED_AS) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
    if (blob?.type === type) return blob
  }
  return null
}

/**
 * Makes a photo as small as it can be and still look good filling a screen. Every photo goes through here before it is
 * kept. Drawing it again also drops everything hidden in the file, such as where it was taken.
 */
export async function shrinkPhoto(file: File, longest = 1800): Promise<Blob> {
  let image: ImageBitmap
  try {
    image = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new YearnError('This photo could not be opened. Try saving it as a JPEG first.', 'bad_photo')
  }
  const scale = Math.min(1, longest / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high' // the default leaves jagged edges, which look worse and take more room
  context.fillStyle = '#fff' // a see-through picture gets paper behind it, not black
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  const blob = await compress(canvas)
  if (!blob) throw new YearnError('This photo could not be prepared. Try another one.', 'bad_photo')
  return blob
}
