// Run the two release formats in a single disposable browser context, including a failed save.
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'

const web = new URL('games/horde-rush/index.html',process.argv[2] ?? 'http://127.0.0.1:5173/')
const offline = new URL('../release/horde-rush/index.html',import.meta.url)
const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL, args:['--enable-unsafe-swiftshader']})
try {
  const ctx = await browser.newContext({viewport:{width:960,height:640}})
  ctx.setDefaultTimeout(90000)
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  const click = selector=>page.locator(selector).click()
  const seen = selector=>page.locator(selector).waitFor({state:'visible'})
  const classic = 'pixel-repair-lab:minigames:horde-rush:records'
  const record = JSON.stringify({12:{stars:3,slain:588,wave:8}})
  await page.goto(web.href)
  await page.evaluate(([k,v])=>localStorage.setItem(k,v),[classic,record])
  await click('[data-menu=endless]')
  await page.locator('.seed input').fill('512')
  await click('.siege .gold')
  await seen('[data-save=saved]')
  // Abort just after writing the simulation but before publishing the new summary.
  await page.evaluate(()=>{
    const original = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function(...args) {
      if (this.name === 'index') throw new DOMException('No space', 'QuotaExceededError')
      return original.apply(this,args)
    }
  })
  await click('[data-act=call]')
  await seen('[data-wave="1"][data-save=error]')
  await page.keyboard.press('p')
  await seen('[data-overlay=pause][data-save=error]')
  await page.reload()
  await click('[data-menu=saves]')
  await click('article[data-slot=endless] .plain')
  await seen('[data-wave="0"][data-overlay=pause]')
  await click('[data-act=save-exit]')
  await click('[data-menu=saves]')
  await seen('article[data-slot=endless] .plain')
  await page.goto(offline.href)
  await click('[data-menu=saves]')
  assert.equal(await page.locator('.saves article .plain').count(),0)
  await click('.rush-nav button:first-child')
  await click('[data-menu=story]')
  await click('.atlas .gold')
  await seen('[data-save=saved]')
  await page.keyboard.press('p')
  await seen('[data-overlay=pause][data-save=saved]')
  await click('[data-act=save-exit]')
  await seen('.atlas')
  await page.goto(web.href)
  await click('[data-menu=saves]')
  await seen('article[data-slot=endless] .plain')
  assert.match(await page.locator('article[data-slot=endless]').innerText(),/#512/)
  assert.equal(await page.locator('.saves article .plain').count(),1)
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),classic),record)
  await page.goto(offline.href)
  await click('[data-menu=saves]')
  await seen('article[data-slot=story] .plain')
  assert.equal(await page.locator('.saves article .plain').count(),1)
  assert.deepEqual(errors,[])
  console.log('Classic records, web siege and offline story isolated. Quota failure retained the prior complete battle.')
} finally { await browser.close() }
