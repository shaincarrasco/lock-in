import { useEffect, useState, useSyncExternalStore } from 'react'
import { today, type Day } from '../lib/dates.ts'

/** Re-renders on a beat, and right away when the phone wakes up. */
export function useNow(every: number, on = true): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!on) return
    const tick = () => setNow(Date.now())
    tick()
    const id = setInterval(tick, every)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [every, on])
  return now
}
export function useToday(): Day {
  useNow(30_000)
  return today()
}
const subscribe = (l: () => void) => {
  window.addEventListener('hashchange', l)
  return () => window.removeEventListener('hashchange', l)
}
export const useRoute = (): string => useSyncExternalStore(subscribe, () => location.hash.replace(/^#\/?/, '').split('?')[0] || 'today')
export const go = (route: string): void => {
  location.hash = `/${route}`
}
