import { PGlite } from '@electric-sql/pglite'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { accounts } from '../../sender/accounts.mjs'
import { open } from './seed.ts'

/** The real account code on a real database, in memory. Only the network in between is pretend. */
async function server() {
  const db = new PGlite()
  await db.exec(readFileSync('sender/schema.sql', 'utf8'))
  const key = () => randomBytes(32).toString('base64')
  const time = { now: Date.now() }
  const handle = accounts({
    clock: () => time.now,
    query: async (sql, args) => (await db.query(sql, args)).rows,
    env: { PEPPER: key(), DATA_KEY: key() },
  })
  const down = new Set<Page>()
  const connect = (page: Page) =>
    page.route('**/account/*', async (route) => {
      if (down.has(page)) return route.abort()
      const r = route.request()
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type' }
      if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      const token = (r.headers().authorization ?? '').replace('Bearer ', '')
      const a = await handle(r.url().split('/').at(-1)!, r.postDataJSON(), { token, ip: 'test' })
      return route.fulfill({ status: a.status, json: a.body, headers })
    })
  /** What an iPhone gets back when Instagram opens. */
  const asks = async (link: string) => (await handle('ask', { key: link }, { token: '', ip: 'phone' })).body.now
  return { connect, down, asks, time }
}
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('lock-in')!))
const another = async (browser: Browser) =>
  (await browser.newContext({ timezoneId: 'America/Chicago', viewport: { width: 390, height: 844 } })).newPage()
const fill = async (page: Page, pin: string, label: RegExp | string = /PIN/) => {
  await page.getByLabel('Phone number').fill('312 555 0142')
  await page.getByLabel(label).fill(pin)
}
const next = (page: Page, name = 'Next') => page.getByRole('button', { name, exact: true }).click()

test('joining: the walk-through sets goals, makes an account, and another device opens it', async ({ page, browser }) => {
  const s = await server()
  await s.connect(page)
  await open(page, { seeded: false, fresh: true, mode: 'simple' })
  await next(page, 'Sign up with my number')
  await fill(page, '1234')
  await next(page, 'Make my account')
  await expect(page.getByRole('alert')).toContainText('first people guess')
  await page.getByLabel(/PIN/).fill('8305')
  await next(page, 'Make my account')
  const code = (await page.getByLabel('Recovery code').innerText()).replace('\n', '-')
  expect(code).toMatch(/^\w{4}-\w{4}-\w{4}-\w{4}$/)
  await next(page, 'I saved it')
  // Any order: height first, the name last.
  const ask = (name: string) => page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await ask('Height')
  await page.getByRole('slider').press('ArrowRight')
  await expect(page.getByText('5′9″')).toBeVisible()
  await page.waitForTimeout(100)
  await page.clock.runFor(400)
  await next(page, 'Save')
  await ask('Goal')
  await ask('Build muscle')
  await ask('Weight')
  await next(page, 'Save')
  await ask('Age')
  await next(page, 'Save')
  await expect(page.getByRole('button', { name: /^Calories a day/ })).toHaveCount(0)
  await ask('How active')
  await ask('Active')
  await ask('Body')
  await next(page, 'Male')
  await ask('Name')
  await page.getByLabel('First name').fill('Sam')
  await next(page, 'Save')
  await ask('Calories a day')
  await expect(page.getByRole('heading', { name: 'Sam, this is your day.' })).toBeVisible()
  await next(page, 'Save')
  await next(page, 'Open the app')
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  const mine = await saved(page)
  expect(mine).toMatchObject({ welcomed: true, body: 'male', profile: { name: 'Sam', height: 69, activity: 'active', goal: 'gain' } })
  expect(mine.days['2026-05-13'].weight).toBe(160)
  expect(mine.goals.kcal).toBeGreaterThan(2500)

  await page.goto('#/account')
  await expect(page.getByText('Saved online')).toBeVisible()
  await next(page, 'Sync now')
  await page.waitForTimeout(300)
  await expect(page.getByText('Saved online')).toBeVisible()
  await page.goto('#/today')

  const mac = await another(browser)
  await s.connect(mac)
  await open(mac, { seeded: false, fresh: true })
  await next(mac, 'Log in')
  await fill(mac, '9174')
  await next(mac, 'Log in')
  await expect(mac.getByRole('alert')).toContainText('does not match')
  await mac.getByLabel(/PIN/).fill('8305')
  await next(mac, 'Log in')
  await expect(mac.getByRole('heading', { name: 'Today' })).toBeVisible()
  expect(await saved(mac)).toMatchObject({ profile: { name: 'Sam' }, goals: mine.goals })

  // Forgot the PIN: the code sets a new one, shows the next code, and the other phone is logged out but keeps its log.
  const third = await another(browser)
  await s.connect(third)
  await open(third, { seeded: false, fresh: true })
  await next(third, 'Log in')
  await next(third, 'I forgot my PIN')
  await fill(third, '6028')
  await third.getByLabel('Recovery code').fill(code)
  await next(third, 'Set it')
  await expect(third.getByRole('heading', { name: 'Keep this code.' })).toBeVisible()
  expect((await third.getByLabel('Recovery code').innerText()).replace('\n', '-')).not.toBe(code)
  await next(third, 'I saved it')
  await expect(third.getByRole('heading', { name: 'Today' })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByText('Logged out. Log in to keep saving online')).toBeVisible()
  expect((await saved(page)).profile.name).toBe('Sam')
})

test('two devices: logs made with no signal meet up, and nothing is lost', async ({ page, browser }) => {
  const s = await server()
  await s.connect(page)
  await open(page, { route: 'account' })
  await fill(page, '8305')
  await next(page, 'Make my account')
  await next(page, 'I saved it')
  await expect(page.getByText('Saved online')).toBeVisible()

  const mac = await another(browser)
  await s.connect(mac)
  await open(mac, { seeded: false, route: 'account' })
  await next(mac, 'Log in')
  await fill(mac, '8305')
  await next(mac, 'Log in')
  await expect(mac.getByRole('heading', { name: 'Today' })).toBeVisible()
  expect((await saved(mac)).sessions).toHaveLength(13)

  s.down.add(page)
  await page.goto('#/today')
  await page.getByRole('button', { name: 'Add 16 ounces of water' }).click()
  await page.clock.runFor(3000)
  await mac.getByLabel('Log anything').fill('called mom')
  await mac.keyboard.press('Enter')
  await mac.clock.runFor(3000)
  await mac.goto('#/account')
  await expect(mac.getByText('Saved online')).toBeVisible()
  await page.goto('#/account')
  await expect(page.getByText(/Goes online when there is signal/)).toBeVisible()
  await page.getByRole('button', { name: 'Log out' }).click()
  await page.getByRole('button', { name: /Tap again/ }).click()
  await expect(page.getByRole('button', { name: /not online yet/ })).toBeVisible()

  s.down.delete(page)
  await next(page, 'Sync now')
  await expect(page.getByText('Saved online')).toBeVisible()
  await next(mac, 'Sync now')
  for (const p of [page, mac])
    await expect
      .poll(async () => (await saved(p)).days['2026-05-13'])
      .toMatchObject({ water: 64, notes: [{ text: 'Called home' }, { text: 'called mom' }] })

  await page.reload()
  await page.getByRole('button', { name: 'Log out' }).click()
  await page.getByRole('button', { name: /Tap again/ }).click()
  await expect(page.getByRole('heading', { name: 'Lock' })).toBeVisible()
  expect((await saved(page)).sessions).toHaveLength(0)
  expect(await page.evaluate(() => localStorage.getItem('lock-in-account'))).toBeNull()
  await mac.reload()
  expect((await saved(mac)).sessions).toHaveLength(13)
})

test('erasing everything also removes the account', async ({ page }) => {
  const s = await server()
  await s.connect(page)
  await open(page, { route: 'account' })
  await fill(page, '8305')
  await next(page, 'Make my account')
  await next(page, 'I saved it')
  await page.goto('#/today')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /^Your data/ }).click()
  await next(page, 'Erase everything')
  await next(page, 'Tap again to erase it here and online')
  await next(page, 'Log in')
  await fill(page, '8305')
  await next(page, 'Log in')
  await expect(page.getByRole('alert')).toContainText('does not match')
})

test('you: change a stat, and the calorie goal follows only when asked', async ({ page }) => {
  await open(page, { route: 'you' })
  await page.getByLabel('Weight (lb)').fill('180')
  await page.keyboard.press('Tab')
  await page.getByLabel('Goal').selectOption('lose')
  await page.getByLabel('Height').selectOption('72')
  expect((await saved(page)).goals.kcal).toBe(2400)
  await page.getByRole('button', { name: /^Use / }).click()
  const now = await saved(page)
  expect(now).toMatchObject({ profile: { goal: 'lose', height: 72 }, days: { '2026-05-13': { weight: 180 } } })
  expect(now.goals.kcal).not.toBe(2400)
  await page.getByRole('button', { name: 'Undo' }).click()
  expect((await saved(page)).goals.kcal).toBe(2400)
})

test('skipping the walk-through keeps everything on the phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await open(page, { seeded: false, fresh: true })
  await next(page, 'Use it without an account')
  await next(page, 'Open the app')
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  // On a small phone the walk-through scrolls. Today still opens at the top.
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
})

for (const theme of ['dark', 'light'] as const) {
  const clean = async (page: Page) =>
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id} ${v.nodes[0]?.html}`)).toEqual([])
  for (const route of ['you', 'account'])
    test(`${route} page has no accessibility problems (${theme})`, async ({ page }) => {
      await open(page, { route, theme })
      await page.waitForTimeout(400)
      await clean(page)
    })
  test(`walk-through has no accessibility problems (${theme})`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.addInitScript((t) => localStorage.setItem('lock-in', JSON.stringify({ version: 1, theme: t })), theme)
    await page.goto('')
    await page.waitForTimeout(900)
    await clean(page)
    await next(page, 'Use it without an account')
    await page.waitForTimeout(450)
    await clean(page)
    for (const [row, done] of [
      ['Name', 'Save'],
      ['Body', 'Male'],
      ['Age', 'Save'],
      ['Height', 'Save'],
      ['Weight', 'Save'],
      ['How active', /^Active/],
      ['Goal', /^Build/],
      ['Calories a day', 'Save'],
    ] as const) {
      await page.getByRole('button', { name: new RegExp(`^${row}`) }).click()
      await page.waitForTimeout(450)
      if (row === 'Name') await page.getByLabel('First name').fill('Sam')
      // The button brightens over a moment once there is a name to save.
      await page.waitForTimeout(250)
      await clean(page)
      await page.getByRole('button', { name: done, exact: true }).click()
      await page.waitForTimeout(450)
    }
    await clean(page)
    await next(page, 'Open the app')
    await page.waitForTimeout(450)
    await clean(page)
  })
}

test('a save from before accounts lands on sign-up, then Simple, with every log kept', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('lock-in')) localStorage.setItem('lock-in', '{"version":1,"days":{"2026-05-12":{"water":40}}}')
  })
  await page.goto('')
  await expect(page.getByRole('button', { name: 'Sign up with my number' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible()
  await next(page, 'Use it without an account')
  await next(page, 'Open the app')
  await expect(page.getByRole('radio', { name: 'Simple' })).toBeChecked()
  await expect(page.getByRole('button', { name: 'Sign up or log in' })).toBeVisible()
  expect((await saved(page)).days['2026-05-12'].water).toBe(40)
})

test('Instagram waits until the workout is saved, and a day off opens it', async ({ page }) => {
  const s = await server()
  await s.connect(page)
  await open(page, { mode: 'simple' })
  await page.goto('#/block')
  await page.getByRole('button', { name: 'Sign up or log in' }).click()
  await fill(page, '8305')
  await next(page, 'Make my account')
  await next(page, 'I saved it')
  s.time.now = await page.evaluate(() => Date.now())
  await page.goto('#/block')
  await page.getByRole('switch', { name: 'Wait for my workout' }).click()
  await expect(page.getByText('Locked right now')).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  const key = (await saved(page)).gate.key as string
  expect(await s.asks(key)).toBe('wait')

  await page.goto('#/first')
  await expect(page.getByRole('heading', { name: 'Workout first.' })).toBeVisible()
  await page.getByRole('button', { name: /^Can't make it/ }).click()
  await page.getByRole('button', { name: 'Take today off instead' }).click()
  await expect(page.getByRole('heading', { name: 'You are free.' })).toBeVisible()
  await page.clock.runFor(2700)
  await expect.poll(() => s.asks(key)).toBe('open')
  await page.getByRole('button', { name: 'Undo' }).click()
  await page.clock.runFor(4000)
  await expect.poll(() => s.asks(key)).toBe('wait')

  // Three push-ups, one of them a bounce that does not count, are two minutes. Then it waits again by itself.
  await page.getByRole('button', { name: 'Do push-ups instead' }).click()
  await page.getByRole('button', { name: 'Count by touch' }).click()
  const spot = page.getByRole('button', { name: 'Count one push-up' })
  await spot.click()
  await spot.click()
  await page.clock.runFor(1000)
  await spot.click()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('2 push-ups, 2 minutes.')).toBeVisible()
  await expect(page.getByText('Go open the app.')).toBeVisible()
  s.time.now = await page.evaluate(() => Date.now())
  expect(await s.asks(key)).toBe('open')
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
  await page.clock.runFor(121_000)
  s.time.now += 121_000
  expect(await s.asks(key)).toBe('wait')
  await expect(page.getByText('Time is up.')).toBeVisible()
  await page.goto('#/first')
  await expect(page.getByRole('heading', { name: 'Workout first.' })).toBeVisible()

  await page.getByRole('button', { name: /^Start/ }).click()
  await page.getByRole('button', { name: '8', exact: true }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('button', { name: 'Finish and save' }).click()
  await page.clock.runFor(4000)
  await expect.poll(() => s.asks(key)).toBe('open')
})
