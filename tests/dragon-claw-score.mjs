// Observe real playback and volume controls on the offline page. No changes to audio output.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'

const browser = await chromium.launch({ channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome' })
try {
  const page = await browser.newPage({offline:true,viewport:{width:1120,height:680}})
  const issues=[]
  page.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url())})
  page.on('pageerror',e=>issues.push(e.message))
  await page.addInitScript(()=>{
    const connect = AudioNode.prototype.connect
    const play = AudioBufferSourceNode.prototype.start
    const paths = new WeakMap()
    const played = window.cues = []
    AudioNode.prototype.connect=function(dest,...args) {
      paths.set(this,dest)
      return connect.call(this,dest,...args)
    }
    AudioBufferSourceNode.prototype.start=function(...args) {
      if (this.buffer?.duration>5) played.push({src:this,gain:paths.get(this)})
      return play.call(this,...args)
    }
  })
  await page.goto(new URL('../release/dragon-claw/index.html',import.meta.url).href)
  await page.locator('.dl-links button:last-child').click()
  const cue = (length)=>page.waitForFunction(t=>window.cues.some(c=>c.src.context.state==='running' && c.src.loop && Math.abs(c.src.buffer.duration-t)<.15),length)
  await cue(32.08)
  const sliders=page.locator('.dl-settings [type=range]')
  await sliders.nth(0).press('Home')
  await page.waitForFunction(()=>window.cues.at(-1).gain.gain.value < .003)
  await sliders.nth(0).press('End')
  await sliders.nth(1).press('Home')
  await page.waitForFunction(()=>window.cues.at(-1).gain.gain.value > .99)
  const mute = page.locator('.dl-settings [type=checkbox]').first()
  await mute.check()
  await page.waitForFunction(()=>window.cues.at(-1).src.context.state==='closed')
  await mute.uncheck()
  await cue(32.08)
  await page.locator('.dl-head button').click()
  await page.locator('.dl-banner nav button:has-text("故事战役")').click()
  await cue(31.52)
  await page.locator('.dl-army').first().click()
  await page.locator('.dc-atlas .dl-gold').click()
  await page.locator('.dl-actions button:has-text("AI")').click()
  await cue(39.66)
  assert.deepEqual(issues,[])
  console.log('Offline title, mute/restore, campaign and battle in seconds',await page.evaluate(()=>window.cues.map(c=>c.src.buffer.duration.toFixed(2))))
} finally {await browser.close()}
