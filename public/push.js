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
