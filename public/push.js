// The part of the service worker that shows notifications. Workbox loads it: see `importScripts` in vite.config.ts.
// The server has already chosen the words, and they never hold anything either person wrote.
self.addEventListener('push', (event) => {
  let nudge = {}
  try { nudge = event.data.json() } catch { /* a browser asks for something to be shown every time, so the words below are used */ }
  event.waitUntil(self.registration.showNotification(nudge.title || 'Something is waiting for you', {
    body: nudge.body || 'Open Yearn to see it.',
    tag: nudge.tag || 'yearn',
    renotify: true,
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    data: { path: nudge.path || '/' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const path = event.notification.data?.path || '/'
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (!open) return self.clients.openWindow(path)
    await open.focus().catch(() => {})
    open.postMessage({ type: 'open', path })
  })())
})
