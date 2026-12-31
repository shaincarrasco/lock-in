import type { Sync } from '../../lib/account.ts'

export const SYNC: Record<Sync | 'out', string> = {
  saved: 'Saved online',
  saving: 'Saving',
  offline: 'Saved here. Goes online when there is signal',
  old: 'Close and reopen the app to get the new version',
  out: 'Logged out. Log in to keep saving online',
}
