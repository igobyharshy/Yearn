import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { supabase, toYearnError, YearnError } from './supabase'

/**
 * Photos and voice notes. A file is named, kept on this device and shown straight away; the outbox uploads it with the
 * thing it belongs to. Paths are `<couple>/<author>/<file>`, which is what the storage rules check.
 */
const DB = 'yearn.files'
const STORE = 'files'
interface Kept { bytes: ArrayBuffer; type: string }

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const request = work(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request.result)
      tx.onerror = tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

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
  await run('readwrite', (s) => s.put(kept, path)).catch(() => {
    throw new YearnError('There is no room left on this device for that file.', 'no_room')
  })
  urls.set(path, URL.createObjectURL(blob))
  return path
}

/** Uploads a kept file. Safe to repeat: one that is already there is left alone. */
export async function sendFile(path: string): Promise<void> {
  const kept = (await run('readonly', (s) => s.get(path)).catch(() => undefined)) as Kept | undefined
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

export const forgetFile = (path: string) => run('readwrite', (s) => s.delete(path)).then(() => undefined, () => undefined)

/** Takes a file off this device and off the server. The database decides whether you may. */
export async function removeFile(path: string) {
  await forgetFile(path)
  const { error } = await supabase.storage.from('media').remove([path])
  if (error) throw toYearnError(error)
}

export async function forgetAllFiles() {
  urls.forEach((url) => URL.revokeObjectURL(url))
  urls.clear()
  await run('readwrite', (s) => s.clear()).catch(() => undefined)
}

/** An address for a photo or voice note, from this device if it is still here, otherwise a link that lasts an hour. */
export function useFile(path: string | null | undefined) {
  const [local, setLocal] = useState<string | null>(() => (path && urls.get(path)) || null)
  const [looked, setLooked] = useState(!!local)
  useEffect(() => {
    let gone = false
    const known = path ? urls.get(path) : undefined
    setLocal(known ?? null)
    setLooked(!!known || !path)
    if (!path || known) return
    void run('readonly', (s) => s.get(path)).catch(() => undefined).then((kept) => {
      if (gone) return
      const k = kept as Kept | undefined
      if (k) {
        const url = URL.createObjectURL(new Blob([k.bytes], { type: k.type }))
        urls.set(path, url)
        setLocal(url)
      }
      setLooked(true)
    })
    return () => { gone = true }
  }, [path])
  const signed = useQuery({
    queryKey: ['file', path?.split('/')[0], path],
    queryFn: async () => {
      const { data, error } = await supabase.storage.from('media').createSignedUrl(path!, 3600)
      if (error) throw toYearnError(error)
      return data.signedUrl
    },
    enabled: !!path && looked && !local,
    staleTime: 50 * 60_000,
    gcTime: 55 * 60_000,
  })
  return { url: local ?? signed.data ?? null, error: signed.error, isPending: !!path && !local && signed.isPending && signed.fetchStatus !== 'paused', refetch: signed.refetch }
}

/**
 * Makes a photo small enough to send on a slow connection. Drawing it again also drops everything hidden in the file,
 * such as where it was taken.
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
  context.fillStyle = '#fff' // a see-through picture gets paper behind it, not black
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84))
  if (!blob) throw new YearnError('This photo could not be prepared. Try another one.', 'bad_photo')
  return blob
}
