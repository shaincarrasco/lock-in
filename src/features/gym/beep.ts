import { inApp, tell } from '../../lib/native.ts'
import { getState } from '../../lib/store.ts'

let ctx: AudioContext | null = null

/** Browsers only allow sound after a tap, so this runs when a workout starts and on each set. */
export function armBeep(): void {
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'ambient' // Mix with music instead of pausing it.
    ctx ??= new AudioContext()
    void ctx.resume()
  } catch {
    ctx = null
  }
}
export function beep(): void {
  if (!getState().train.sound) return
  if (inApp) void tell('buzz')
  if ('vibrate' in navigator) navigator.vibrate([120, 60, 120])
  if (!ctx || ctx.state !== 'running') return
  for (const [i, hz] of [660, 880].entries()) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    const t = ctx.currentTime + i * 0.18
    o.frequency.value = hz
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16)
    o.connect(g).connect(ctx.destination)
    o.start(t)
    o.stop(t + 0.17)
  }
}
