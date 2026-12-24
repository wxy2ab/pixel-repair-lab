// Build the single-file release first. Uses a fresh profile with migrated classic records
// at the four crossroads. Only the UI drives battle, including speed and AI handoff.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const folder = resolve('release/dragon-claw')
const file = pathToFileURL(resolve(folder,'index.html'))
await mkdir(resolve(folder,'screens'),{recursive:true})
const cases = [
  ['finale-blue', 0, 0, 4, 'zh', 1366,768],
  ['finale-red', 1, 4, 4, 'zh', 1366,768],
  ['optional-courier', 0, 0, 5, 'zh', 844,390],
  ['optional-trial', 1, 3, 6, 'en', 920,414],
]
const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'})
try {
  for (const [id,side,chapter,pin,lang,width,height] of cases) {
    if (process.argv.length>2 && !process.argv.includes(id)) continue
    const page = await browser.newPage({ viewport:{width,height}, hasTouch:true, offline:true })
    const errors = []
    page.on('pageerror', err=>errors.push(err.message))
    page.on('request', r=>{if (r.url().startsWith('http')) errors.push(r.url())})
    await page.addInitScript(() => {
      const levels = Object.fromEntries([7,9,49,54].map(n=>[n,{stars:2,seconds:238}]))
      localStorage.setItem('pixel-repair-lab:dragon-claw',JSON.stringify({levels,speed:3}))
    })
    const snap = name => page.screenshot({path:resolve(folder,'screens',name+'.png')})
    await page.goto(file.href+'?lang='+lang)
    await page.locator('.dl-banner nav button').first().tap()
    await page.locator('.dl-army').nth(side).tap()
    await page.locator('.dc-atlas nav button').nth(chapter).tap()
    await page.locator('.da-pin').nth(pin).tap()
    const name = await page.locator('.da-book h1').innerText()
    console.log(id,name)
    if(id.startsWith('finale'))await snap(id+'-map')
    await page.locator('.dc-atlas footer .dl-gold').tap()
    assert.equal(await page.locator('.dl-head h1').innerText(),name)
    await page.locator('.dl-actions .dl-plain').tap()
    await page.locator('.dc-deed').waitFor({timeout:60000})
    if (pin>4) {
      const goal = await page.locator('.dl-goal').textContent()
      assert.match(goal,/\d/)
      console.log('Goal', goal)
    }
    const signal = page.locator('.dc-toasts [data-tone=bad]').filter({hasText:/筹集|saving/}).first()
    await signal.waitFor({timeout:160000})
    await signal.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
    console.log('Signal',await signal.textContent())
    await snap(id)
    if (pin>4) console.log('Now',await page.locator('.dl-goal').textContent())
    if (id==='optional-trial') {
      await page.locator('.dl-root[data-page=review]').waitFor({timeout:360000})
      const verdict = await page.locator('.dl-head h1').textContent()
      console.log(verdict,await page.locator('.dl-box').first().innerText())
      await snap(id+'-review')
      assert.equal(verdict,'Victory')
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
} finally {await browser.close()}
