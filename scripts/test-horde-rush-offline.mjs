// Run after build:horde-rush. A local browser profile tests a real file:// reload without a server.
import { strict as assert } from 'node:assert'
import { copyFile, mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const source = new URL('../release/horde-rush/index.html', import.meta.url)
const pageURL = pathToFileURL(join(await mkdtemp(join(tmpdir(),'rush-')), 'index.html'))
await copyFile(source,pageURL)
const html = await readFile(pageURL, 'utf8')
assert.ok(html.includes('third-party-licenses'))
assert.ok(!html.includes('src="./main.tsx"'))
const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL, args:['--enable-unsafe-swiftshader']})
try {
  const context = await browser.newContext({offline:true, viewport:{width:1280,height:720}, reducedMotion:'reduce'})
  const errors = []
  context.setDefaultTimeout(90_000)
  context.on('page', p=>p.on('pageerror', e=>errors.push(e.message)))
  context.on('request', r=>{if (/^https?:/.test(r.url())) errors.push(r.url())})
  await context.addInitScript(() => {
    const AudioElement = window.Audio
    window.tracks = []
    window.Audio = class extends AudioElement {
      constructor(url) { super(url); window.tracks.push(this) }
    }
    if (location.hash === '#no-worker') window.Worker = class { constructor() { throw new Error('Worker denied') } }
  })
  let page = await context.newPage()
  const loc = selector=>page.locator(selector)
  const click = selector=>loc(selector).click()
  const visible = selector=>loc(selector).waitFor({state:'visible'})
  const state = ()=>loc('[data-testid=horde-rush]').evaluate(el=>{
    const {wave,cleared,gold,core,buildings,foes,allies,phase} = el.dataset
    return {wave,cleared,gold,core,buildings,foes,allies,phase}
  })
  await page.goto(pageURL.href)
  await visible('.rush-ui.still')
  assert.equal(await loc('.firelight').count(),0)
  assert.ok(await loc('h1 img').evaluate(el=>el.naturalWidth > 500))
  await click('.honors')
  await page.waitForFunction(()=>window.tracks.some(t=>!t.paused && t.currentTime>0))
  assert.equal(await loc('[data-medal]').count(),100)
  assert.equal(await loc('.earned').count(),0)
  await click('.rush-nav button:first-child')
  await click('[data-menu=endless]')
  await loc('.seed input').fill('4321')
  await loc('.fields select').nth(2).selectOption('3')
  assert.equal(await loc('.scout > polyline[stroke-dasharray]').count(),3)
  await click('.siege .gold')
  await visible('[data-save=saved]')
  await click('[data-act=call]')
  await visible('[data-wave="1"][data-save=saved]')
  await page.keyboard.press('p')
  await visible('[data-overlay=pause][data-save=saved]')
  const before = await state()
  await click('[data-act=save-exit]')
  await visible('[data-menu=saves]')
  await page.close()
  page = await context.newPage()
  await page.goto(pageURL.href+'#no-worker')
  await click('[data-menu=saves]')
  await visible('article[data-slot=endless] .plain')
  assert.match(await loc('article[data-slot=endless]').innerText(),/4321/)
  await click('article[data-slot=endless] .plain')
  await visible('[data-overlay=pause]')
  assert.deepEqual(await state(),before)
  await click('[data-act=resume]')
  await visible('[data-wave="1"]:not([data-overlay=pause])')
  await page.waitForFunction(()=>window.tracks.filter(t=>!t.paused && t.currentTime>0).length===1)
  await page.keyboard.press('p')
  await page.waitForFunction(()=>window.tracks.every(t=>t.paused))
  await visible('[data-overlay=pause][data-save=saved]')
  await click('[data-act=save-exit]')
  await click('[data-menu=story]')
  await click('.atlas .gold')
  await click('[data-act=skip]')
  await click('[data-act=auto]')
  await click('button[data-auto=all]')
  await click('button.hr-wide')
  await click('button.hr-wide')
  await click('[data-act=call]')
  await visible('[data-wave="1"]')
  if (process.argv.includes('--win')) {
    const start = Date.now()
    await loc('[data-act=finish]').waitFor({timeout:420000})
    console.log('Offline first battle won at 3x in',Math.round((Date.now()-start)/1000),'s')
    await click('[data-act=finish]')
    await click('.popup .gold')
    await visible('[data-mission="2"][aria-pressed=true]')
    await visible('[data-mission="31"].ready')
    await click('.rush-nav button:first-child')
    await click('.honors')
    await visible('[data-medal=departure] .earned')
  }
  assert.deepEqual(errors,[])
  console.log('Offline HTML, map, achievements, battle, save, reload, resume passed.', before)
} finally {
  await browser.close()
}
