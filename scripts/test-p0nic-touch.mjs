import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

// Runs a real game on a simulated touch screen; the gold joystick indicates
// that the running game received and handled a drag, not just a tap on its frame.
const server = await preview({ configFile: false, build: { outDir: 'dist-standalone' }, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined })
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
  const page = await context.newPage()
  await page.goto(server.resolvedUrls.local[0] + '#minigames/p0nic', { waitUntil: 'domcontentloaded', timeout: 120_000 })
  const frame = page.frameLocator('.p0nic-screen iframe')
  const canvas = frame.locator('#mirui')
  await canvas.waitFor({ state: 'visible', timeout: 120_000 })
  await frame.locator('#boot-overlay').waitFor({ state: 'detached', timeout: 120_000 })
  await page.waitForTimeout(3000)
  // Start, choose the default character, and confirm the default weapon.
  await canvas.tap({ position: { x: 120, y: 168 } })
  await page.waitForTimeout(1500)
  await canvas.tap({ position: { x: 260, y: 246 } })
  await page.waitForTimeout(1500)
  await canvas.tap({ position: { x: 260, y: 242 } })
  await page.waitForTimeout(4000)
  const rect = await canvas.boundingBox()
  assert.ok(rect)
  const gold = () => canvas.evaluate(element => {
    const ctx = element.getContext('2d')
    const { width, height } = element
    const data = ctx.getImageData(0, 0, width, height).data
    let n = 0
    for (let y = Math.floor(height * .62); y < Math.floor(height * .9); y++) {
      for (let x = Math.floor(width * .06); x < Math.floor(width * .37); x++) {
        const i = 4 * (y * width + x)
        if (data[i] > 160 && data[i + 1] > 90 && data[i + 1] < 220 && data[i + 2] < 75) n++
      }
    }
    return n
  })
  const before = await gold()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rect.x + 60, y: rect.y + 232 }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: rect.x + 115, y: rect.y + 232 }] })
  await page.waitForTimeout(1000)
  const during = await gold()
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  assert.ok(during > before + 80, `joystick did not respond: before ${before}, during ${during}`)
  console.log(`P0NIC touch: started game and activated joystick (${before} -> ${during} gold pixels)`)
  await context.close()
} finally {
  await browser.close()
  await server.close()
}
