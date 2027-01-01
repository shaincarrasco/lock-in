import { inApp } from './native.ts'

/**
 * Gets the newest version without asking. A phone keeps the app open for days, so it looks again each time it wakes,
 * and starts over with the new version at a moment when nothing is being typed, picked or trained.
 */
const busy = () =>
  location.hash.startsWith('#/workout') ||
  !!document.querySelector('[role=dialog], [data-hold]') ||
  !!document.activeElement?.matches('input, textarea, select')

export function startUpdates(): void {
  if (inApp || !import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const sw = navigator.serviceWorker
  let fresh = false
  const tryNow = () => {
    if (fresh && !busy()) location.reload()
  }
  // The first visit gets its worker too, but there is nothing old to replace.
  const had = !!sw.controller
  sw.addEventListener('controllerchange', () => {
    fresh ||= had
    tryNow()
  })
  void sw
    .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
    .then((r) => {
      const look = () => void r.update().catch(() => {})
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return
        tryNow()
        look()
      })
      setInterval(look, 30 * 60_000)
    })
    .catch(() => {})
  window.addEventListener('hashchange', () => setTimeout(tryNow, 400))
}
