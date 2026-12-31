import { useEffect } from 'react'
import { toast } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'

/** Offers a new version, but never in the middle of a workout. */
export function UpdateBar({ quiet }: { quiet: boolean }) {
  const {
    needRefresh: [ready],
    updateServiceWorker,
  } = useRegisterSW()
  useEffect(() => {
    if (ready && !quiet)
      toast('A new version is ready', {
        duration: Infinity,
        id: 'update',
        action: { label: 'Update', onClick: () => void updateServiceWorker(true) },
      })
  }, [ready, quiet, updateServiceWorker])
  return null
}
