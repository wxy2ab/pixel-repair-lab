import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

// Check orientation changes against the packaged app, without a network connection.
const server = await preview({ configFile: false, build: { outDir: 'dist-standalone' },
  preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
let browser
try {
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const base = server.resolvedUrls.local[0]
  await context.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort())
  const page = await context.newPage()
  await page.goto(base + '#minigames/p0nic')
  const frame = page.frameLocator('.p0nic-screen iframe')
  await frame.locator('#boot-overlay').waitFor({ state: 'detached', timeout: 90000 })
  const canvas = frame.locator('#mirui')
  await canvas.evaluate(() => { window.__orientationTest = 'same-game' })
  await page.locator('.mini-view-toggle').click()
  const landscape = page.locator('.mini-landscape-toggle')
  await landscape.click()
  assert.equal(await landscape.getAttribute('aria-pressed'), 'true')
  assert.equal(await canvas.evaluate(() => window.__orientationTest), 'same-game')
  const size = await frame.locator('body').evaluate(() => ({ width: innerWidth, height: innerHeight }))
  assert.ok(size.width > size.height, `landscape frame is ${size.width} x ${size.height}`)
  // A WebView can retain the child's old innerWidth while the iframe itself
  // has no layout box. Check the embedding surface as well as its viewport.
  const surface = await page.locator('.p0nic-screen iframe').boundingBox()
  assert.ok(surface && surface.width > 0 && surface.height > 0, 'landscape iframe must remain visible')
  await landscape.click()
  assert.equal(await landscape.getAttribute('aria-pressed'), 'false')
  assert.equal(await canvas.evaluate(() => window.__orientationTest), 'same-game')
  await page.locator('.mini-view-toggle').click()
  assert.equal(await canvas.evaluate(() => window.__orientationTest), 'same-game')
  // A device can rotate independently of the manual landscape button.
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForFunction(() => matchMedia('(orientation: landscape)').matches)
  assert.equal(await canvas.evaluate(() => window.__orientationTest), 'same-game')
  const rotated = await frame.locator('body').evaluate(() => ({ width: innerWidth, height: innerHeight }))
  assert.ok(rotated.width > 0 && rotated.height > 0, 'game remains visible after device rotation')
  await context.close()
  console.log('P0NIC portrait to landscape to portrait: frame remained running')
} finally {
  await browser?.close()
  await server.close()
}
