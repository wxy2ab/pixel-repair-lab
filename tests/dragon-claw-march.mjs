// Real file:// round trip. No injected progress, simulated time or commands outside the UI.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { fileURLToPath } from 'node:url'
import { mkdir, writeFile } from 'node:fs/promises'

const root=new URL('../release/dragon-claw/',import.meta.url)
const gpu=process.argv.includes('--gpu'), phone=process.argv.includes('--phone')
const profile=gpu ? (phone?'phone-gpu/':'gpu/') : (phone?'phone-software/':'')
const out=new URL('screens/'+profile,root)
await mkdir(out,{recursive:true})
const browser=await chromium.launch({ channel:process.env.PLAYWRIGHT_CHANNEL||'chrome',
  args:[...(gpu?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']),'--enable-precise-memory-info'] })
const viewport=phone?{width:844,height:390}:{width:1180,height:680}
const page=await browser.newPage({offline:true,viewport,hasTouch:phone})
const renderer=await page.evaluate(()=>{
  const gl=document.createElement('canvas').getContext('webgl2')
  const ext=gl?.getExtension('WEBGL_debug_renderer_info')
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
})
console.log(renderer,viewport)
const errors=[],samples=[]
const css=s=>page.locator(s).first()
const hit=s=>phone?css(s).tap():css(s).click()
const snap=async name=>{await page.waitForTimeout(400);await page.screenshot({path:fileURLToPath(new URL(name+'.jpg',out)),quality:90})}
const log=async name=>{console.log(name, (await page.locator('body').innerText()).replaceAll('\n',' ').slice(0,125));await snap(name)}
page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
page.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
page.setDefaultTimeout(80000)
const measure=async()=>{
  const cdp=await page.context().newCDPSession(page)
  for(let i=0;i<40 && await page.locator('.dc-canvas').count();i++){
    const sample=await page.evaluate(()=>new Promise(resolve=>{
      let frames=0
      const begin=performance.now()
      function sample(t){frames++;if(t-begin>=3300)resolve({time:document.querySelector('.dc-tug time')?.innerText,fps:+(frames*1000/(t-begin)).toFixed(2)})
        else requestAnimationFrame(sample)}
      requestAnimationFrame(sample)
    }))
    const before=await cdp.send('Memory.getDOMCounters')
    if(i%5===0)await cdp.send('HeapProfiler.collectGarbage')
    const heap=await cdp.send('Runtime.getHeapUsage')
    samples.push({...sample,...before,heap:heap.usedSize,afterGC:i%5===0?await cdp.send('Memory.getDOMCounters'):undefined})
    if(i===4||i===12)await log('march-'+i)
  }
  await cdp.detach()
}
try {
  await page.goto(new URL('index.html',root).href)
  await hit('.dl-links button:last-child')
  if(!gpu)await page.locator('.dl-settings input[type=checkbox]').nth(1).check()
  await hit('.dl-head button')
  await hit('button:has-text("无尽远征")')
  await page.locator('.dl-form select').nth(1).selectOption('easy')
  await css('[inputmode=numeric]').fill('2026')
  await log('march')
  await hit('.dl-box .dl-gold')
  await hit('.dl-actions button:has-text("AI")')
  await hit('[aria-label*="战斗速度"]');await hit('[aria-label*="战斗速度"]')
  await measure()
  await page.locator('[data-page=review]').waitFor({timeout:270000})
  await log('march-result')
  assert.ok((await css('.dl-head h1').innerText()).includes('凯旋'))
  await hit('button:has-text("整备军团")')
  await log('camp')
  const before=await css('.dl-routes').innerText()
  await page.reload()
  await hit('button:has-text("继续游戏")')
  assert.equal(await css('.dl-routes').innerText(),before)
  await hit('.dl-routes button:last-child')
  assert.match(await css('.dl-head h1').innerText(),/远征 2/)
  await hit('.dl-actions .dl-gold')
  await hit('[aria-label="暂停"]')
  assert.ok(Number(await css('.dc-purse b').innerText())<500)
  for(let i=0;i<11;i++)await hit('.dc-army')
  await css('.dc-assisted').waitFor()
  await hit('.dl-pause button:has-text("保存并返回")')
  await hit('button:has-text("继续游戏")')
  await css('.dc-assisted').waitFor()
  await hit('.dl-pause button:has-text("保存并返回")')
  await hit('button:has-text("自由对战")')
  const pick=page.locator('.dl-form select')
  await pick.nth(0).selectOption('1')
  await pick.nth(2).selectOption('fork')
  await pick.nth(3).selectOption('gale')
  await pick.nth(4).selectOption('blue-sky')
  await css('[inputmode=numeric]').fill('8451')
  await log('free')
  await hit('.dl-box .dl-gold')
  assert.match(await css('.dl-brief').innerText(),/8451/)
  await hit('.dl-actions .dl-plain')
  await page.waitForTimeout(8800)
  await log('free-field')
  await hit('[aria-label="暂停"]')
  for(let i=0;i<11;i++)await hit('.dc-army')
  await css('.dc-assisted').waitFor()
  await hit('.dl-pause button:has-text("保存并返回")')
  await hit('button:has-text("读取存档")')
  assert.equal(await page.locator('.dl-saves button:has-text("宝箱")').count(),2)
  await log('chests')
  assert.deepEqual(errors,[])
} catch(error) { await log('march-error').catch(()=>{});throw error }
finally {
  await writeFile(new URL('long-run.json',out), JSON.stringify({renderer,viewport,low:!gpu,samples,errors},null,2))
  await browser.close()
}
