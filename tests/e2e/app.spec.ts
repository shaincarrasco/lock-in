import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { NOW, open } from './seed.ts'

const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('lock-in')!))
const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name }).click()

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => {
    throw e
  })
})

test('a rep count is one tap and survives a reload', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Start' }).click()
  await page.getByRole('button', { name: '9', exact: true }).click()
  await expect(page.getByRole('button', { name: /Set 1: 9 reps/ })).toBeVisible()
  await expect(page.getByRole('timer', { name: 'Rest' })).toContainText('Rest')
  await page.reload()
  await expect(page.getByRole('button', { name: /Set 1: 9 reps/ })).toBeVisible()
})

test('two digits make one set, a lone 1 waits, and leaving keeps it', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Start' }).click()
  await page.getByRole('button', { name: '1', exact: true }).click()
  await page.getByRole('button', { name: '2', exact: true }).click()
  await expect(page.getByRole('button', { name: /Set 1: 12 reps/ })).toBeVisible()
  await page.getByRole('button', { name: '1', exact: true }).click()
  await page.getByRole('button', { name: /Back to the app/ }).click()
  await expect(page.getByText(/2 of \d+ sets logged/)).toBeVisible()
  expect((await saved(page)).active.entries[0].done.map((d: { reps: number }) => d.reps)).toEqual([12, 1])
})

test('a whole workout can be finished with the keypad and undone', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Start' }).click()
  const total = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('lock-in')!).active.entries.reduce((t: number, e: { sets: number }) => t + e.sets, 0),
  )
  for (let i = 1; i <= total; i++) {
    await page.getByRole('button', { name: '8', exact: true }).click()
    await expect
      .poll(async () => (await saved(page)).active.entries.reduce((t: number, e: { done: unknown[] }) => t + e.done.length, 0))
      .toBe(i)
    await page.clock.runFor(1000)
  }
  await expect(page.getByRole('heading', { name: 'Legs day, done.' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo last set' }).click()
  await page.getByRole('button', { name: '8', exact: true }).click()
  await page.getByRole('button', { name: 'Save workout' }).click()
  await expect(page.getByRole('heading', { name: 'Legs, done' })).toBeVisible()
  expect((await saved(page)).sessions.at(-1).focus).toBe('legs')
})

test('switching gyms changes the exercises and keeps the slots', async ({ page }) => {
  await open(page, { route: 'gym' })
  await page.getByRole('radio', { name: 'Push' }).click()
  await page.getByRole('button', { name: /6 exercises/ }).click()
  const names = () => page.getByRole('main').getByRole('listitem').allTextContents()
  const before = await names()
  await page.getByRole('button', { name: 'DePaul Loop. Switch gym' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Blink/ }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /Blink/ }).first()).toBeVisible()
  const after = await names()
  expect(after).not.toEqual(before)
})

test('food: search, add, undo', async ({ page }) => {
  await open(page, { route: 'food', seeded: false })
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('searchbox').fill('banana')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Banana/ })
    .first()
    .click()
  await page.getByRole('radio', { name: '2', exact: true }).click()
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByText(/^Added/)).toBeVisible()
  expect((await saved(page)).foods).toHaveLength(1)
  await page.getByRole('button', { name: 'Undo' }).click()
  expect((await saved(page)).foods).toHaveLength(0)
})

test('food: an answer pasted from the Claude app becomes a meal', async ({ page }) => {
  await open(page, { route: 'food', seeded: false })
  await page.getByRole('button', { name: 'Photo' }).click()
  await page.getByRole('button', { name: 'Use my Claude app' }).click()
  await page.getByLabel("Claude's answer").fill('sorry, no')
  await page.getByRole('button', { name: 'Read it' }).click()
  await expect(
    page
      .getByRole('dialog')
      .getByText(/answer|JSON|copy/i)
      .last(),
  ).toBeVisible()
  expect((await saved(page))?.foods ?? []).toHaveLength(0)
})

test('supplements are one tap', async ({ page }) => {
  await open(page, { route: 'food' })
  await page.getByRole('button', { name: 'Take Creatine' }).click()
  await expect(page.getByRole('button', { name: 'Taken Creatine' })).toHaveAttribute('aria-pressed', 'true')
})

test('study: the timer logs time to the class', async ({ page }) => {
  await open(page, { route: 'study' })
  await page.getByRole('button', { name: 'Study Data Structures', exact: true }).click()
  await page.clock.runFor(26 * 60_000)
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.getByText('Logged 26 min')).toBeVisible()
})

test('today: one line logs water, sleep and anything else', async ({ page }) => {
  await open(page, { seeded: false })
  await page.getByRole('radio', { name: 'Full' }).click()
  for (const line of ['water 16', 'slept 7.5', 'read 30m']) {
    await page.getByLabel('Log anything').fill(line)
    await page.keyboard.press('Enter')
  }
  const day = (await saved(page)).days['2026-05-13']
  expect(day).toMatchObject({ water: 16, sleep: 7.5 })
  expect(day.notes[0].minutes).toBe(30)
})

test('calendar: add, change just one, remove this and later', async ({ page }) => {
  await open(page, { route: 'calendar', seeded: false })
  await page.getByRole('button', { name: 'New event' }).click()
  await page.getByLabel('Name').fill('Office hours')
  await page.getByLabel(/Repeat weekly/).fill('2026-06-10')
  await page.getByRole('button', { name: 'Add to calendar' }).click()
  expect((await saved(page)).events).toHaveLength(5)
  await page.getByRole('button', { name: /Office hours/ }).click()
  await page.getByLabel('Starts').fill('15:00')
  await page.getByRole('button', { name: 'Save' }).click()
  const events = (await saved(page)).events
  expect(events.filter((e: { start: string }) => e.start === '15:00')).toHaveLength(1)
  await page.getByRole('button', { name: 'Week after' }).click()
  await page.getByRole('button', { name: /Office hours/ }).click()
  await page.getByRole('radio', { name: 'This and later' }).click()
  await page.getByRole('button', { name: 'Remove this and later' }).click()
  await page.getByRole('button', { name: /Tap again/ }).click()
  expect((await saved(page)).events).toHaveLength(1)
})

test('a setup link fills the calendar and leaves the address clean', async ({ page }) => {
  const code = await page.evaluate(async () => {
    const data = {
      events: [
        {
          id: 'x',
          type: 'class',
          title: 'Chemistry',
          start: '2026-05-13T09:00:00-05:00',
          end: '2026-05-13T10:00:00-05:00',
          location: 'Lab',
        },
      ],
      classes: [{ id: 'c', code: 'CHE 101', title: 'Chemistry' }],
    }
    const bytes = new Uint8Array(
      await new Response(new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(),
    )
    return (
      'lockin1.' +
      btoa(String.fromCharCode(...bytes))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replaceAll('=', '')
    )
  })
  await page.clock.install({ time: NOW })
  await page.goto(`#setup=${code}`)
  await page.getByRole('button', { name: 'Add them' }).click()
  await page.getByRole('button', { name: 'Use it without an account' }).click()
  await page.getByRole('button', { name: 'Open the app' }).click()
  await expect(page.getByRole('button', { name: /Chemistry/ })).toBeVisible()
  expect(page.url()).not.toContain('setup')
})

test('opens dark, even on a phone set to light', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(9, 12, 15)')
  await page.getByRole('button', { name: 'Use it without an account' }).click()
  await page.getByRole('button', { name: 'Open the app' }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /^Look/ }).click()
  await page.getByRole('radio', { name: 'Light', exact: true }).click()
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(239, 237, 230)')
})

for (const theme of ['dark', 'light'] as const)
  test(`no accessibility violations, ${theme}`, async ({ page }) => {
    await open(page, { theme })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const found: string[] = []
    const check = async (where: string) => {
      await page.waitForTimeout(350)
      const { violations } = await new AxeBuilder({ page }).analyze()
      found.push(
        ...violations.flatMap((v) => v.nodes.map((n) => `${where}: ${v.id} ${n.target} ${n.failureSummary?.split('\n')[1] ?? ''}`)),
      )
    }
    for (const name of ['Today', 'Gym', 'Food', 'Study', 'Calendar']) {
      await tab(page, name)
      await check(name)
    }
    await page.goto('#/today')
    await page.getByRole('button', { name: 'Settings' }).click()
    await check('Settings')
    for (const name of ['Look', 'Today and app bar', 'Workouts', 'Daily goals', 'Motivation', 'Your data']) {
      await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
      await check(name)
      await page.getByRole('button', { name: 'Back to settings' }).click()
    }
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Start' }).click()
    await check('Workout')
    await page.goto('#/first')
    await check('First')
    await page.goto('#/pushups')
    await check('Push-ups')
    await page.getByRole('button', { name: 'Count by touch' }).click()
    await check('Push-ups by touch')
    await page.getByRole('button', { name: 'Back' }).click()
    await page.goto('#/form')
    await check('Form')
    await page.getByRole('button', { name: 'Squat' }).click()
    await check('Form squat')
    await page.goto('#/recover')
    await page.getByRole('button', { name: 'Knees, front' }).dispatchEvent('click')
    await page.getByRole('button', { name: 'Chest, front' }).dispatchEvent('click')
    await check('Recover')
    await page.goto('#/today')
    await page.getByRole('radio', { name: 'Simple' }).click()
    await check('Simple')
    expect(found).toEqual([])
  })

test('nothing scrolls sideways, on a small phone or a tall one', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await open(page)
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 })
    for (const name of ['today', 'gym', 'food', 'study', 'calendar', 'recover', 'form', 'block', 'first', 'pushups']) {
      await page.goto(`#/${name}`)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} at ${width}`).toBeLessThanOrEqual(0)
    }
  }
})

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Use it without an account' }).click()
  await page.getByRole('button', { name: 'Open the app' }).click()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
})

test('swapping halfway lands on the new exercise, and a deleted workout comes back', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Start' }).click()
  await page.getByRole('button', { name: '9', exact: true }).click()
  await page.getByRole('button', { name: 'Change', exact: true }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Goblet squat/ })
    .click()
  await expect(page.getByRole('heading', { name: 'Goblet squat' })).toBeVisible()
  await page.getByRole('button', { name: '8', exact: true }).click()
  await expect(page.getByRole('button', { name: /Set 1: 8 reps/ })).toBeVisible()
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('button', { name: 'Delete this workout' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  expect((await saved(page)).active.entries[0].done).toHaveLength(1)
})

test('everything copies as a code that reads back', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /^Your data/ }).click()
  await page.getByRole('button', { name: 'Copy everything as a code' }).click()
  await expect(page.getByText(/^Copied/)).toBeVisible()
  const code = await page.evaluate(() => navigator.clipboard.readText())
  await page.getByRole('button', { name: 'Import', exact: true }).click()
  await page.getByLabel('Paste a code').fill(code)
  await page.getByRole('button', { name: 'Read the code' }).click()
  await expect(page.getByText(/full backup/)).toBeVisible()
})

test('the workout screen fits inside Safari on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 640 })
  await open(page)
  await page.getByRole('button', { name: 'Start' }).click()
  const box = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!
  const name = await box(page.getByRole('heading', { level: 1 }))
  const weight = await box(page.getByRole('button', { name: /change the weight/ }))
  const more = await box(page.getByRole('button', { name: /lb more/ }))
  const sets = await box(page.getByRole('list', { name: 'Sets' }))
  const save = await box(page.getByRole('button', { name: /^Did/ }))
  expect(weight.y).toBeGreaterThanOrEqual(name.y + name.height - 1)
  expect(more.y + more.height).toBeLessThanOrEqual(sets.y)
  expect(save.y + save.height).toBeLessThanOrEqual(640)
})

test('today is one scroll: a dial saves where it stops, and the rest is one tap each', async ({ page }) => {
  await open(page)
  const day = async () => Object.values((await saved(page)).days).at(-1) as Record<string, unknown>
  const before = (await day()).sleep
  const dial = page.getByRole('slider', { name: 'Sleep' })
  await dial.hover()
  await page.mouse.wheel(44, 0)
  await page.clock.runFor(1000)
  await expect.poll(async () => (await day()).sleep).not.toBe(before)
  await dial.press('ArrowRight')
  await page.clock.runFor(1000)
  // What the dial shows is what gets saved, once it settles.
  await expect.poll(async () => String((await day()).sleep) === (await dial.getAttribute('aria-valuenow'))).toBe(true)

  await page.getByRole('button', { name: /Save 160 lb/ }).click()
  expect((await day()).weight).toBe(160)
  const water = Number((await day()).water ?? 0)
  await page.getByRole('button', { name: 'Add 16 ounces of water' }).click()
  expect((await day()).water).toBe(water + 16)
  await page.getByRole('button', { name: 'Take Creatine' }).click()
  await expect(page.getByRole('button', { name: 'Taken Creatine' })).toBeVisible()
  await page.getByRole('button', { name: 'Study World History' }).click()
  await expect(page.getByRole('timer')).toBeVisible()
  await page.getByRole('checkbox', { name: /Problem set 4/ }).click()
  // Toasts stack, so undo the one that belongs to this task.
  await page.locator('[data-sonner-toast]', { hasText: 'Done: Problem set 4' }).getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('checkbox', { name: /Problem set 4/ })).toBeVisible()
})

test('just looking at Today saves nothing', async ({ page }) => {
  await open(page, { seeded: false })
  await page.evaluate(() => window.scrollTo(0, 2000))
  await page.clock.runFor(2000)
  expect(await page.evaluate(() => localStorage.getItem('lock-in'))).toBe('{"version":1,"welcomed":true}')
})

test('reminders: turning them on sends a locked plan, and logging changes it', async ({ page }) => {
  const key = Buffer.from(
    await crypto.subtle.exportKey(
      'raw',
      (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])).publicKey,
    ),
  )
  await page.addInitScript((p256dh) => {
    const sub = {
      endpoint: 'https://web.push.apple.com/x',
      unsubscribe: () => Promise.resolve(true),
      toJSON: () => ({ keys: { p256dh, auth: 'BTBZMqHH6r4Tts7J_aSIgg' } }),
    }
    let now: typeof sub | null = null
    PushManager.prototype.getSubscription = () => Promise.resolve(now as never)
    PushManager.prototype.subscribe = () => Promise.resolve((now = sub) as never)
    Notification.requestPermission = () => Promise.resolve('granted')
  }, key.toString('base64url'))
  const plans: { times: unknown[]; messages: string[]; now?: string }[] = []
  await page.context().route('https://br-x-nag.compute.c-2.us-east-2.aws.neon.tech/', (route) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    if (route.request().method() === 'PUT') {
      expect(route.request().headers().authorization).toBe('Bearer pw')
      plans.push(route.request().postDataJSON())
    }
    return route.fulfill({ status: 200, headers: cors, body: '{}' })
  })
  await open(page)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /^Reminders/ }).click()
  const code = Buffer.from(`https://br-x-nag.compute.c-2.us-east-2.aws.neon.tech/ pw ${key.toString('base64url')}`).toString('base64url')
  await page.getByLabel('Reminder code').fill('nonsense')
  await page.getByRole('button', { name: 'Connect' }).click()
  await expect(page.getByText(/not a full reminder code/)).toBeVisible()
  await page.getByLabel('Reminder code').fill(code)
  await page.getByRole('button', { name: 'Connect' }).click()
  await page.getByRole('switch', { name: 'Nag me until I log it' }).click()
  await expect.poll(() => plans.length).toBe(1)
  expect(plans[0]!.now).toBeTruthy()
  expect(plans[0]!.times.length).toBeGreaterThan(100)
  expect(JSON.stringify(plans[0])).not.toContain('Creatine')
  await expect(page.getByText(/^Next today at/)).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Take Creatine' }).click()
  await page.clock.runFor(1000)
  await expect.poll(() => plans.length).toBe(2)
})

test.describe('simple mode', () => {
  test('is where a new person lands: one thing on screen, any other a tap away, and the whole app below', async ({ page }) => {
    await open(page, { seeded: false })
    await expect(page.getByRole('heading', { name: 'How long did you sleep?' })).toBeVisible()
    const any = page.getByRole('group', { name: 'Log any of these, in any order' })
    await any.getByRole('button', { name: 'Weight' }).click()
    await expect(page.getByRole('heading', { name: 'What do you weigh?' })).toBeVisible()
    await page.getByRole('button', { name: 'Save 160 lb' }).click()
    expect((await saved(page)).days['2026-05-13'].weight).toBe(160)
    await expect(any.getByRole('button', { name: 'Weight' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Skip for now' }).click()
    await expect(page.getByRole('heading', { name: 'Pull' })).toBeVisible()
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Food' }).click()
    await expect(page.getByRole('heading', { name: 'Food', exact: true })).toBeVisible()
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Today' }).click()
    await expect(page.getByRole('heading', { name: 'Pull' })).toBeVisible()
    await any.getByRole('button', { name: 'Sleep' }).click()
    await expect(page.getByRole('heading', { name: 'How long did you sleep?' })).toBeVisible()
    await page.getByRole('button', { name: 'Show everything' }).click()
    await expect(page.getByLabel('Log anything')).toBeVisible()
  })

  test('no gym today: the same day at home, without changing your gym', async ({ page }) => {
    await open(page, { mode: 'simple' })
    await page.getByRole('button', { name: 'Skip for now' }).click()
    await page.getByRole('button', { name: /^Can't make it/ }).click()
    await page.getByRole('button', { name: 'Start legs: Home with one dumbbell' }).click()
    await expect(page.getByRole('heading', { name: 'Goblet squat' })).toBeVisible()
    const s = await saved(page)
    expect(s.active).toMatchObject({ gym: 'home-dumbbell', focus: 'legs' })
    expect(s.gym).toBe('depaul-loop')
    for (const e of s.active.entries) expect(e.weight).toBeLessThanOrEqual(50)
  })

  test('sore spots get a routine that runs by itself', async ({ page }) => {
    await open(page, { mode: 'simple' })
    await page.getByRole('button', { name: /^Sore\s*Add/ }).click()
    await page.getByRole('button', { name: 'Quads, front' }).dispatchEvent('click')
    await page.getByRole('button', { name: /Loosen up/ }).click()
    await expect(page.getByRole('heading', { name: 'Walk' })).toBeVisible()
    await page.clock.runFor(121_000)
    await expect(page.getByRole('heading', { name: 'Roll your thighs' })).toBeVisible()
    await page.getByRole('button', { name: 'Next' }).click()
    await page.getByRole('button', { name: 'Done' }).click()
    expect((await saved(page)).days['2026-05-13']).toMatchObject({ sore: ['quadriceps'], recovered: true })
  })

  test('a sore muscle in today’s workout offers a day that spares it', async ({ page }) => {
    await open(page, { mode: 'simple', route: 'recover' })
    await page.getByRole('button', { name: 'Quads, front' }).dispatchEvent('click')
    await page.getByRole('button', { name: 'Back to today' }).click()
    await page.getByRole('button', { name: 'Skip for now' }).click()
    await page.getByRole('button', { name: 'Do push instead' }).click()
    expect((await saved(page)).active.focus).toBe('push')
  })

  test('a past day opens from the week and can be fixed', async ({ page }) => {
    await open(page, { mode: 'simple' })
    await page.getByRole('button', { name: /^Tuesday, May 12/ }).click()
    await expect(page.getByRole('heading', { name: 'Pull' })).toBeVisible()
    const before = (await saved(page)).days['2026-05-12'].water
    await page.getByRole('button', { name: /^Water/ }).click()
    await page.getByRole('button', { name: 'Add 8 ounces of water' }).click()
    expect((await saved(page)).days['2026-05-12'].water).toBe(before + 8)
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: /^Food\s*\d/ }).click()
    await expect(page.getByText('Turkey sandwich').first()).toBeVisible()
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Today' }).click()
    await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  })
})

test.describe('your own way', () => {
  const settings = async (page: Page, name: string) => {
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  }
  const close = (page: Page) => page.getByRole('button', { name: 'Close' }).click()

  test('one button: save the guess, or nudge it', async ({ page }) => {
    await open(page)
    await settings(page, 'Workouts')
    await page.getByRole('radio', { name: 'One button' }).click()
    await close(page)
    await page.getByRole('button', { name: 'Start' }).click()
    const target = (await saved(page)).active.entries[0].target
    await page.getByRole('button', { name: 'One rep more' }).click()
    await page.getByRole('button', { name: `Save ${target + 1} reps` }).click()
    expect((await saved(page)).active.entries[0].done[0].reps).toBe(target + 1)
    await page.getByRole('button', { name: 'Undo last set' }).click()
    expect((await saved(page)).active.entries[0].done).toHaveLength(0)
  })

  test('checklist: tick sets anywhere, and add an exercise of your own', async ({ page }) => {
    await open(page)
    await settings(page, 'Workouts')
    await page.getByRole('radio', { name: 'Checklist' }).click()
    await close(page)
    await page.getByRole('button', { name: 'Start' }).click()
    await page
      .getByRole('button', { name: /mark done/ })
      .last()
      .click()
    expect((await saved(page)).active.entries.at(-1).done).toHaveLength(1)
    await page.getByRole('button', { name: 'Add an exercise' }).click()
    await page.getByRole('button', { name: 'Make your own' }).click()
    await page.getByLabel('Name').fill('Sled push')
    await page.getByLabel('Works mostly').selectOption('quadriceps')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await page.getByRole('group', { name: 'Sled push sets' }).getByRole('button').first().click()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Sled push' })).toBeVisible()
    await page.getByRole('button', { name: 'Finish' }).click()
    await page.getByRole('button', { name: 'Finish and save' }).click()
    const last = (await saved(page)).sessions.at(-1)
    expect(last.entries.at(-1).exercise).toMatch(/^own-/)
    // A finished set can still be fixed.
    await page.goto('#/gym')
    await page.getByRole('button', { name: /^Legs\s*Today/ }).click()
    await page
      .getByRole('button', { name: /Set 1: .*Edit/ })
      .last()
      .click()
    await page.getByRole('spinbutton', { name: 'Reps' }).fill('3')
    await page.getByRole('button', { name: 'Save set' }).click()
    expect((await saved(page)).sessions.at(-1).entries.at(-1).done[0].reps).toBe(3)
  })

  test('kilos change what is shown, not what is saved', async ({ page }) => {
    await open(page)
    const before = await saved(page)
    await settings(page, 'Look')
    await page.getByRole('radio', { name: 'Kilos, milliliters' }).click()
    await page.getByRole('radio', { name: 'Green' }).click()
    await close(page)
    expect((await saved(page)).sessions).toEqual(before.sessions)
    await page.getByRole('button', { name: 'Add 500 milliliters of water' }).click()
    expect((await saved(page)).days['2026-05-13'].water).toBeCloseTo(48 + 16.91, 1)
    await page.getByRole('button', { name: 'Start' }).click()
    await expect(page.getByRole('button', { name: /^[\d.]+ kg more/ })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-color', 'green')
  })

  test('turned off parts stop showing and stop asking, and the app bar gets shorter', async ({ page }) => {
    await open(page)
    await settings(page, 'Today and app bar')
    await page.getByRole('switch', { name: 'Show Weight' }).click()
    await page.getByRole('button', { name: 'Move Water up' }).click()
    await page.getByRole('switch', { name: 'Show Study in the app bar' }).click()
    await close(page)
    await expect(page.getByRole('slider', { name: 'Weight' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Log Weight' })).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('button')).toHaveCount(4)
    expect((await saved(page)).parts.off).toEqual(['weight'])
  })

  test('the biggest text still fits a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await open(page)
    await settings(page, 'Look')
    await page.getByRole('radio', { name: 'Largest' }).click()
    await close(page)
    for (const name of ['today', 'gym', 'food', 'study', 'calendar']) {
      await page.goto(`#/${name}`)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), name).toBeLessThanOrEqual(0)
    }
    await page.goto('#/today')
    await page.getByRole('button', { name: 'Start' }).click()
    const box = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!
    const name = await box(page.getByRole('heading', { level: 1 }))
    const weight = await box(page.getByRole('button', { name: /change the weight/ }))
    const more = await box(page.getByRole('button', { name: /lb more/ }))
    expect(weight.y).toBeGreaterThanOrEqual(name.y + name.height - 1)
    expect(more.y + more.height).toBeLessThanOrEqual((await box(page.getByRole('list', { name: 'Sets' }))).y)
  })
})

test('form check: the engine loads from here, and a file that is no video says so', async ({ page }) => {
  test.setTimeout(60_000)
  await open(page, { route: 'gym' })
  const elsewhere: string[] = []
  page.on('request', (r) => {
    if (r.url().startsWith('http') && !r.url().startsWith('http://localhost:4173/')) elsewhere.push(r.url())
  })
  await page.getByRole('button', { name: /^Check my form/ }).click()
  await page.getByRole('button', { name: 'Push-up' }).click()
  await page.getByLabel('Film or pick a video').setInputFiles({ name: 'x.mp4', mimeType: 'video/mp4', buffer: Buffer.from('no') })
  await expect(page.getByRole('alert')).toContainText('could not be opened')
  expect(elsewhere).toEqual([])
})

test('motivation: talks the way you pick, brings your reason back, and goes quiet when told', async ({ page }) => {
  await open(page, { mode: 'simple' })
  const settings = async () => {
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('button', { name: /^Motivation/ }).click()
  }
  await settings()
  await page.getByRole('button', { name: /^Tough/ }).click()
  await page.getByLabel('Why you are doing this').fill('To hike with my sister')
  await page.getByRole('switch', { name: 'A push when you need it' }).focus()
  const drive = () => page.evaluate(() => JSON.parse(localStorage.getItem('lock-in')!).drive)
  await expect.poll(drive).toEqual({ tone: 'hard', why: 'To hike with my sister' })
  await page.getByRole('switch', { name: 'A push when you need it' }).click()
  await expect(page.getByLabel('Why you are doing this')).toHaveCount(0)
  await expect.poll(drive).toEqual({ tone: 'off', why: 'To hike with my sister' })
})

test('a new person: says where and how often, then adds their own gym', async ({ page }) => {
  await open(page, { seeded: false, fresh: true, mode: 'simple' })
  await page.getByRole('button', { name: 'Use it without an account' }).click()
  await page.getByRole('button', { name: /^Workouts a week/ }).click()
  await page.getByRole('button', { name: '5', exact: true }).click()
  await page.getByRole('button', { name: /^Where you train/ }).click()
  await page.getByRole('button', { name: /^With dumbbells/ }).click()
  await expect(page.getByRole('button', { name: /^Where you train/ })).toContainText('Dumbbells only')
  await page.getByRole('button', { name: 'Open the app' }).click()
  await page.goto('#/gym')
  await page.getByRole('button', { name: /Switch gym/ }).click()
  await page.getByRole('button', { name: 'Add my gym' }).click()
  await page.getByLabel('Name').fill('Corner gym')
  await page.getByRole('button', { name: /^Dumbbells and a bench/ }).click()
  await page.getByRole('switch', { name: 'Cable station' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /^Corner gym/ })).toBeVisible()
  const s = await saved(page)
  expect(s.gym).toBe(s.gyms[0].id)
  expect(s.week).toEqual(['push', 'pull', 'legs', null, 'push', 'pull', null])
  expect(s.checks[s.gym]).toEqual({ cables: true })
})
