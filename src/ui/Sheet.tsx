import type { ReactNode } from 'react'
import { Drawer } from 'vaul'
import { ChevronLeft, X } from 'lucide-react'

/** Bottom sheet you can drag away. Built on vaul. */
export function Sheet({
  open,
  onClose,
  title,
  hint,
  children,
  footer,
  back,
  page,
}: {
  open: boolean
  onClose: () => void
  title: string
  hint?: string
  children: ReactNode
  footer?: ReactNode
  /** For a sheet with pages inside it. */
  back?: { label: string; onClick: () => void }
  /** A new page starts at its top. */
  page?: string
}) {
  return (
    <Drawer.Root open={open} onOpenChange={(o) => !o && onClose()} repositionInputs>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-[rgb(12_15_18/0.5)]" />
        <Drawer.Content
          {...(!hint && { 'aria-describedby': undefined })}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] max-w-xl flex-col rounded-t-sheet border-t border-line bg-bg text-ink outline-none"
        >
          <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-ink-3/40" />
          <div className="flex shrink-0 items-start justify-between gap-3 px-5 pt-3 pb-3">
            {back && (
              <button
                type="button"
                aria-label={back.label}
                onClick={back.onClick}
                className="tap -ml-1.5 grid size-11 shrink-0 place-items-center rounded-full bg-sunken"
              >
                <ChevronLeft size={22} />
              </button>
            )}
            <div className="min-w-0 flex-1 pt-1.5">
              <Drawer.Title className="wide text-title font-bold">{title}</Drawer.Title>
              {hint && <Drawer.Description className="mt-1 text-sub text-ink-2">{hint}</Drawer.Description>}
            </div>
            <Drawer.Close
              aria-label="Close"
              className="tap -mr-1.5 grid size-11 shrink-0 place-items-center rounded-full bg-sunken text-ink-2"
            >
              <X size={20} strokeWidth={2.4} />
            </Drawer.Close>
          </div>
          <div key={page} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
            {children}
          </div>
          {footer && <div className="shrink-0 border-t border-line px-5 pt-3">{footer}</div>}
          <div className="h-[max(16px,env(safe-area-inset-bottom))] shrink-0" />
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
