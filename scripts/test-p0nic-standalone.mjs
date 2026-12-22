import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

// Exercise the actual offline package without the game server or Internet.
const server = await preview({ configFile: false, build: { outDir: 'dist-standalone' },
  preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
let browser
try {
  const base = server.resolvedUrls.local[0]
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] })
  for (const device of [
    { name: 'desktop', viewport: { width: 1366, height: 900 }, hasTouch: false },
    { name: 'phone', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  ]) {
    const { name, ...settings } = device
    const context = await browser.newContext({ ...settings, serviceWorkers: 'block' })
    const external = []
    await context.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin === new URL(base).origin && !url.pathname.startsWith('/api/')) return route.continue()
      external.push(url.href)
      return route.abort()
    })
    const page = await context.newPage()
    const wasmResponse = page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/p0nic_bg.wasm'), { timeout: 60_000 })
    await page.goto(base + '#minigames/p0nic')
    const wasm = await wasmResponse
    assert.equal(wasm.status(), 200)
    assert.match(wasm.headers()['content-type'], /^application\/wasm/)
    const frame = page.frameLocator('.p0nic-screen iframe')
    await frame.locator('#boot-overlay').waitFor({ state: 'detached', timeout: 90_000 })
    const canvas = frame.locator('#mirui')
    await canvas.waitFor({ state: 'visible' })
    // Mirui renders through Canvas 2D. Check that the game painted varied pixels,
    // rather than merely creating a canvas or downloading the WASM module.
    await page.waitForTimeout(1000)
    const painted = await canvas.evaluate(element => {
      const ctx = element.getContext('2d')
      if (!ctx || element.width < 10 || element.height < 10) return false
      const { data } = ctx.getImageData(0, 0, element.width, element.height)
      const colors = new Set()
      for (let i = 0; i < data.length; i += 256) {
        colors.add(`${data[i]},${data[i + 1]},${data[i + 2]},${data[i + 3]}`)
        if (colors.size > 8) return true
      }
      return false
    })
    assert.equal(painted, true, `${name}: expected rendered game pixels`)
    if (device.hasTouch) await canvas.tap({ position: { x: 40, y: 40 } })
    else await canvas.click({ position: { x: 40, y: 40 } })
    // Switching the surrounding fullscreen layout must preserve the running world.
    await canvas.evaluate(() => { window.__p0nicTestMarker = 'same-game' })
    const fullscreen = page.locator('.mini-view-toggle')
    await fullscreen.click()
    assert.equal(await fullscreen.getAttribute('aria-pressed'), 'true')
    assert.equal(await canvas.evaluate(() => window.__p0nicTestMarker), 'same-game')
    await fullscreen.click()
    assert.equal(await fullscreen.getAttribute('aria-pressed'), 'false')
    assert.equal(await canvas.evaluate(() => window.__p0nicTestMarker), 'same-game')
    await page.locator('.mini-back').click()
    await page.locator('.p0nic-screen iframe').waitFor({ state: 'detached' })
    await page.getByRole('link', { name: '公司修罗场生存', exact: true }).waitFor()
    assert.deepEqual(external, [], `${name}: unexpected external requests`)
    await context.close()
    console.log(`P0NIC standalone ${name}: loaded WASM, rendered and returned offline`)
  }
} finally {
  await browser?.close()
  await server.close()
}
