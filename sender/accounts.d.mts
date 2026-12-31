type From = { token: string; ip: string }
type Reply = {
  status: number
  body: {
    error?: string
    token: string
    recovery: string
    version?: number
    data?: string
    until?: number
    on?: boolean
    key?: string
    now?: 'wait' | 'open'
  }
}
export const weakPin: (pin: string) => boolean
export const cleanPhone: (x: unknown) => string | null
export const accounts: (on: {
  query: (sql: string, args?: unknown[]) => Promise<unknown[]>
  env: { PEPPER: string; DATA_KEY: string }
  clock?: () => number
}) => (name: string, body: unknown, from: From) => Promise<Reply>
