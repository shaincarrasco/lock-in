import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { NOW, seed } from './seed.ts'

/** The page as the iPhone app shows it. Swift is a stand-in here, and remembers what it was asked. */
const HERE = 'http://localhost:4174/'
type Asked = { act: string; list?: unknown[]; on?: boolean; text?: string }
async function start(page: Page, route: string) {
  await page.clock.install({ time: NOW })
  await page.addInitScript(
    (state) => {
      if (!localStorage.getItem('lock-in')) localStorage.setItem('lock-in', JSON.stringify(state))
      const now = { on: false, picked: 0, allowed: 'unasked', notify: 'unasked' }
      const asked: object[] = []
      const postMessage = (m: { act: string; on?: boolean }) => {
        asked.push(m)
        if (m.act === 'block') Object.assign(now, { on: m.on, allowed: 'yes' })
        if (m.act === 'pick') now.picked = 2
        if (m.act === 'notify') now.notify = 'yes'
        return Promise.resolve({ ...now })
      }
      Object.assign(window, { asked, webkit: { messageHandlers: { lock: { postMessage } } } })
    },
    seed('dark', 'simple'),
  )
  await page.goto(`${HERE}#/${route}`)
  await page.getByRole('main').waitFor()
}
const asked = (page: Page, act: string) =>
  page.evaluate((a) => (window as unknown as { asked: Asked[] }).asked.filter((x) => x.act === a), act)

test('iPhone app: blocking is one switch and a pick, with no account', async ({ page }) => {
  await start(page, 'block')
  await expect(page.getByText('Shortcuts')).toHaveCount(0)
  await page.getByRole('switch', { name: 'Wait for my workout' }).click()
  await expect(page.getByText('2 picked')).toBeVisible()
  await expect(page.getByText('Locked right now')).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
  const before = (await asked(page, 'waits')).at(-1)!.list as [number, number][]
  expect(before[0]![0]).toBeLessThan(NOW.getTime())

  // Push-ups move the lock, and the phone hears it at once.
  await page.goto(`${HERE}#/first`)
  await page.getByRole('button', { name: 'Do push-ups instead' }).click()
  await page.getByRole('button', { name: 'Count by touch' }).click()
  await page.getByRole('button', { name: 'Count one push-up' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('Go open the app.')).toBeVisible()
  const after = (await asked(page, 'waits')).at(-1)!.list as [number, number][]
  expect(after[0]![0]).toBeGreaterThan(NOW.getTime())
})

test('iPhone app: reminders need no code, and the log is kept twice', async ({ page }) => {
  await start(page, 'today')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /^Reminders/ }).click()
  await expect(page.getByLabel('Reminder code')).toHaveCount(0)
  await page.getByRole('switch', { name: 'Nag me until I log it' }).click()
  await page.clock.runFor(1000)
  await expect(page.getByText(/^Next /)).toBeVisible()
  const list = (await asked(page, 'nags')).at(-1)!.list!
  expect(list.length).toBeGreaterThan(10)
  expect(list.length).toBeLessThanOrEqual(60)
  expect(JSON.parse((await asked(page, 'keep')).at(-1)!.text!).nag.on).toBe(true)
})
