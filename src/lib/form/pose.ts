import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import type { Frame } from './measure.ts'

/*
 * Finds the joints in a video, on this phone. The video never leaves it. The model is Google's MediaPipe Pose
 * Landmarker (full), Apache 2.0. It is served from this site, fetched the first time someone checks a lift, and
 * kept after that, so it also works with no signal.
 */
const AT = `${import.meta.env.BASE_URL}pose/`
/** About what the first download is, in MB. */
export const DOWNLOAD = 14
const LONGEST = 45
const MOST = 240

let ready: Promise<PoseLandmarker> | null = null
async function load(): Promise<PoseLandmarker> {
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
  const files = await FilesetResolver.forVisionTasks(AT.slice(0, -1))
  return PoseLandmarker.createFromOptions(files, {
    // The processor is slower than the graphics chip, and gives the same answer on every phone.
    baseOptions: { modelAssetPath: `${AT}pose_landmarker_full.task`, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numPoses: 1,
  })
}
export class FormError extends Error {}

export async function getPose(): Promise<PoseLandmarker> {
  ready ??= load()
  try {
    return await ready
  } catch (e) {
    ready = null
    throw new FormError(
      navigator.onLine
        ? 'The form checker did not load. Try again.'
        : 'The first check needs signal to download. After that it works anywhere.',
      {
        cause: e,
      },
    )
  }
}

const once = (el: HTMLVideoElement, what: 'seeked' | 'loadeddata', signal: AbortSignal) =>
  new Promise<void>((done, fail) => {
    const stop = AbortSignal.any([signal, AbortSignal.timeout(15_000)])
    const bad = () => fail(new FormError('This video could not be opened. Film it with your camera app and try again.'))
    el.addEventListener(what, () => done(), { once: true, signal: stop })
    el.addEventListener('error', bad, { once: true, signal: stop })
    stop.addEventListener('abort', bad, { once: true })
  })

/** iPhones load nothing until a video plays, so it plays for an instant, muted. */
export async function openVideo(el: HTMLVideoElement, file: Blob, signal: AbortSignal): Promise<string> {
  const url = URL.createObjectURL(file)
  el.muted = true
  el.playsInline = true
  const loaded = once(el, 'loadeddata', signal)
  el.src = url
  el.play().then(
    () => el.pause(),
    () => {},
  )
  await loaded
  el.pause()
  if (!el.videoWidth || !Number.isFinite(el.duration)) throw new FormError('This video could not be read. Try another one.')
  return url
}

/** Steps through the video and finds the joints in each frame. `onFrame` gets how far along it is, from 0 to 1. */
export async function track(
  el: HTMLVideoElement,
  onFrame: (share: number, frame: Frame | null) => void,
  signal: AbortSignal,
): Promise<Frame[]> {
  const pose = await getPose()
  const length = Math.min(el.duration, LONGEST)
  const step = Math.max(1 / 12, length / MOST)
  const wide = el.videoWidth / el.videoHeight
  const out: Frame[] = []
  // The model wants a clock that only goes up, even across videos.
  const base = performance.now()
  for (let t = 0; t < length; t += step) {
    signal.throwIfAborted()
    const arrived = once(el, 'seeked', signal)
    el.currentTime = Math.min(t, el.duration - 0.01)
    await arrived
    const found = pose.detectForVideo(el, base + t * 1000).landmarks[0]
    const frame = found ? { t, joints: found.map((p) => ({ x: p.x * wide, y: p.y, seen: p.visibility ?? 0 })) } : null
    if (frame) out.push(frame)
    onFrame(Math.min(1, t / length), frame)
    // Lets the screen draw between frames.
    await new Promise((r) => setTimeout(r))
  }
  return out
}
