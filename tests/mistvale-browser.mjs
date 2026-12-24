import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'

const bundled = process.env.MISTVALE_BUNDLE === '1'
const entry = new URL(bundled ? '../release/Mistvale.html' : '../games/mistvale/index.html', import.meta.url)
const saveKey = 'mistvale:campaign:v1'
async function click(page, name) {
  const area = await page.locator('dialog[open]').count() ? 'dialog[open] ' : ''
  await page.locator(area + '[data-do="' + name + '"]:visible').first().click()
}
const saved = (page, key = saveKey) => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key)

// `site` serves the folder of the game to tests that need more than a page from a disk may do.
async function offline(t, mobile = false, site = '') {
  const channels = process.env.PLAYWRIGHT_CHANNEL ? [process.env.PLAYWRIGHT_CHANNEL] : [undefined, 'chrome', 'msedge']
  let browser
  for (const channel of channels) {
    try {
      browser = await chromium.launch({ channel })
      break
    } catch (error) {
      if (!/executable doesn't exist|distribution .* is not found/i.test(error.message)) throw error
    }
  }
  if (!browser) return t.skip('Install a local Chromium, Chrome or Edge to exercise the offline campaigns')
  const errors = []
  t.after(async () => {
    await browser.close()
    assert.deepEqual(errors, [])
  })
  const page = await browser.newPage({
    offline: !site, hasTouch: mobile, isMobile: mobile,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 880 },
  })
  page.setDefaultTimeout(15000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('requestfailed', request => errors.push(request.url().slice(0, 100)))
  page.on('request', request => {
    if (!/^(file|data|blob):/.test(request.url()) && !(site && request.url().startsWith(site))) errors.push(request.url().slice(0, 100))
  })
  await page.goto(site ? site + 'index.html' : entry.href)
  await page.waitForFunction(() => window.MV?.board?.s && MV.board.scale > 0)
  assert.equal(await page.evaluate(() => navigator.onLine), !!site)
  return page
}


export { offline, click, saved }
