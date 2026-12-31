// Versions before this one waited for a tap on "Update" that was easy to miss, and stayed old. The first time this
// version takes over it reloads them itself. Everything logged is already saved by then.
const MOVED = 'lock-updates-itself'
let replaces = false
self.addEventListener('install', () => {
  replaces = !!self.registration.active
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      if (await caches.has(MOVED)) return
      await caches.open(MOVED)
      if (!replaces) return
      await self.clients.claim()
      // Not awaited: the page waits for this worker to finish starting, so waiting for the page would hang both.
      for (const page of await self.clients.matchAll({ type: 'window' })) page.navigate(page.url).catch(() => {})
    })(),
  )
})
// Part of the service worker: shows a reminder when one arrives, and opens Today when it is tapped.
self.addEventListener('push', (event) => {
  let n = {}
  try {
    n = event.data.json().notification
  } catch {
    // An empty or unreadable message still has to show something, or the phone stops delivering them.
  }
  const count = Number(n.app_badge) || 0
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(n.title || 'Lock In', {
        body: n.body || 'Something is waiting to be logged.',
        icon: 'icon-192.png',
      }),
      count && self.navigator.setAppBadge ? self.navigator.setAppBadge(count).catch(() => {}) : null,
    ]),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((open) => (open[0] ? open[0].focus() : self.clients.openWindow('./#/today'))),
  )
})
