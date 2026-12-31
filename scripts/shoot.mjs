// Saves a screenshot of every section to shots/. Run the preview server first. Usage: npm run shots -- light
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { open } from '../tests/e2e/seed.ts'

const themes = process.argv[2] ? [process.argv[2]] : ['dark', 'light']
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
for (const theme of themes) {
  const page = await browser.newPage({
    baseURL: 'http://localhost:4173/lock-in/',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    timezoneId: 'America/Chicago',
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(6000)
  page.on('console', (m) => m.type() === 'error' && console.log(theme, m.text()))
  page.on('pageerror', (e) => console.log(theme, e.message))
  await open(page, { theme })
  for (const name of ['Today', 'Gym', 'Food', 'Study', 'Calendar']) {
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name }).click()
    await page.waitForTimeout(700)
    await page.screenshot({ path: `shots/${theme}-${name.toLowerCase()}.png` })
  }
  await page.goto('#/recover')
  await page.waitForTimeout(500)
  await page.screenshot({ path: `shots/${theme}-recover.png` })
  await page.goto('#/today')
  await page.getByRole('radio', { name: 'Simple' }).click()
  await page.waitForTimeout(700)
  await page.screenshot({ path: `shots/${theme}-simple.png` })
  await page.goto('#/gym')
  await page.getByRole('button', { name: /^Start/ }).click()
  await page.waitForTimeout(900)
  await page.screenshot({ path: `shots/${theme}-workout.png` })
  await page.close()
}
await browser.close()
