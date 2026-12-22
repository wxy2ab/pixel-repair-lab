import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

// Simulates the JavaScript bridge supplied by the Harmony shell. This is not a device test.
const server = await preview({ configFile: false, build: { outDir: 'dist-standalone' },
  preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
let browser
try {
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await context.addInitScript(() => {
    window.pixelRepairFullscreen = { setActive(active) { document.documentElement.dataset.immersive = String(active) } }
  })
  const page = await context.newPage()
  await page.goto(server.resolvedUrls.local[0] + '#minigames/p0nic')
  const frame = page.frameLocator('.p0nic-screen iframe')
  await frame.locator('#boot-overlay').waitFor({ state: 'detached', timeout: 90000 })
  const canvas = frame.locator('#mirui')
  await canvas.evaluate(() => { window.__harmonyTest = 'same-game' })
  const toggle = page.locator('.mini-view-toggle')
  await toggle.tap()
  await page.waitForFunction(() => document.documentElement.dataset.immersive === 'true')
  assert.equal(await page.evaluate(() => document.fullscreenElement), null)
  const landscape = page.locator('.mini-landscape-toggle')
  await landscape.tap()
  assert.equal(await landscape.getAttribute('aria-pressed'), 'true')
  const size = await frame.locator('body').evaluate(() => ({ width: innerWidth, height: innerHeight }))
  assert.ok(size.width > size.height)
  assert.equal(await canvas.evaluate(() => window.__harmonyTest), 'same-game')
  await page.evaluate(() => window.dispatchEvent(new Event('pixel-repair-exit-fullscreen')))
  await page.waitForFunction(() => document.documentElement.dataset.immersive === 'false')
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
  assert.equal(await canvas.evaluate(() => window.__harmonyTest), 'same-game')
  await context.close()
  console.log('P0NIC simulated Harmony bridge: fullscreen, landscape and system back preserved the game')
} finally {
  await browser?.close()
  await server.close()
}
