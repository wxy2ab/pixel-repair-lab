import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

// Exercise the actual game through the station language control. The game
// exposes its live language, screen, health and floor, not a cached message.
const server = await preview({ configFile: false, build: { outDir: 'dist-standalone' },
  preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
let browser
try {
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined })
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:locale', 'en'))
  await page.goto(server.resolvedUrls.local[0] + '#minigames/p0nic', { waitUntil: 'domcontentloaded', timeout: 120_000 })
  const element = page.locator('.p0nic-screen iframe')
  await element.waitFor({ timeout: 120_000 })
  const frame = page.frameLocator('.p0nic-screen iframe')
  const canvas = frame.locator('#mirui')
  await frame.locator('#boot-overlay').waitFor({ state: 'detached', timeout: 120_000 })
  const state = () => element.evaluate(el => el.contentWindow.stationGameState())
  await page.waitForFunction(() => document.querySelector('.p0nic-screen iframe')?.contentWindow?.stationGameState?.().startsWith('En|'), null, { timeout: 30_000 })
  await canvas.click()
  await canvas.press('Space')
  await page.waitForTimeout(1000)
  for (let i = 0; i < 3; i++) {
    await canvas.press('Enter')
    await page.waitForTimeout(1000)
  }
  await page.waitForTimeout(1000)
  await canvas.press('Escape')
  await page.waitForTimeout(500)
  const before = (await state()).split('|')
  assert.equal(before.length, 4)
  assert.equal(before[0], 'En')
  assert.equal(before[1], 'Arena', 'test must switch languages during a real game')
  await element.evaluate(el => { el.contentWindow.__p0nicLanguageMarker = true })
  await page.locator('.language-switch').getByRole('button', { name: '中文' }).click()
  await page.waitForFunction(() => document.querySelector('.p0nic-screen iframe')?.contentWindow?.stationGameState?.().startsWith('Zh|'), null, { timeout: 30_000 })
  const chinese = (await state()).split('|')
  assert.deepEqual(chinese.slice(1), before.slice(1), 'changing language must preserve screen, health and floor')
  assert.equal(await element.evaluate(el => el.contentWindow.__p0nicLanguageMarker), true, 'game must not reload')
  await page.locator('.language-switch').getByRole('button', { name: 'EN', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('.p0nic-screen iframe')?.contentWindow?.stationGameState?.().startsWith('En|'), null, { timeout: 30_000 })
  assert.deepEqual((await state()).split('|').slice(1), before.slice(1))
  assert.equal(await element.evaluate(el => el.contentWindow.__p0nicLanguageMarker), true)
  console.log('P0NIC follows station language in an active game without resetting screen, health or floor.')
} finally {
  await browser?.close()
  await server.close()
}
