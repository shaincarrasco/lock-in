import { BONES } from '../../lib/form/judge.ts'
import { at, type Frame, type Side } from '../../lib/form/measure.ts'

/** Draws the joints over a video. With no side given, both sides are drawn. */
export function drawPose(
  canvas: HTMLCanvasElement | null,
  video: HTMLVideoElement,
  frame: Frame | null | undefined,
  side: Side | null,
): void {
  const c = canvas?.getContext('2d')
  if (!canvas || !c) return
  const [w, h] = [canvas.clientWidth * 2, canvas.clientHeight * 2]
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h })
  c.clearRect(0, 0, w, h)
  if (!frame) return
  const wide = video.videoWidth / video.videoHeight
  const style = getComputedStyle(canvas)
  c.lineWidth = Math.max(5, h / 130)
  c.lineCap = 'round'
  c.strokeStyle = style.getPropertyValue('--rope-ink')
  c.fillStyle = style.getPropertyValue('--tape')
  for (const s of side === null ? ([0, 1] as const) : [side]) {
    for (const [a, b] of BONES) {
      const [p, q] = [at(frame, a, s), at(frame, b, s)]
      if (Math.min(p.seen, q.seen) < 0.4) continue
      c.beginPath()
      c.moveTo((p.x / wide) * w, p.y * h)
      c.lineTo((q.x / wide) * w, q.y * h)
      c.stroke()
    }
    for (const name of ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'] as const) {
      const p = at(frame, name, s)
      if (p.seen < 0.4) continue
      c.beginPath()
      c.arc((p.x / wide) * w, p.y * h, Math.max(5, h / 110), 0, 7)
      c.fill()
    }
  }
}
