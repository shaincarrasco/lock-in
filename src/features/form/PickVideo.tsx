import { Video } from 'lucide-react'
import { cn } from '../../ui/cn.ts'

/** A file button that opens the camera or the photo library. The phone asks which. */
export function PickVideo({ label, look = 'main', onFile }: { label: string; look?: 'main' | 'soft'; onFile: (f: File) => void }) {
  return (
    <label
      className={cn(
        'tap flex min-h-15 w-full cursor-pointer items-center justify-center gap-2 rounded-control text-title font-semibold focus-within:outline-3 focus-within:outline-rope-ink',
        look === 'main' ? 'bg-rope text-on-rope' : 'bg-sunken text-ink',
      )}
    >
      <Video size={21} aria-hidden />
      {label}
      <input
        type="file"
        accept="video/*"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) onFile(f)
        }}
      />
    </label>
  )
}
