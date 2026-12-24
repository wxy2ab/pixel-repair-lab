// Offline acceptance uses only player controls, a fresh browser profile and the release file.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'

const input = new URL('../release/dragon-claw/index.html',import.meta.url)
const out = new URL('../release/dragon-claw/screens/',import.meta.url)
await mkdir(out,{recursive:true})
const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const errors=[], external=[], profile=[]
async function check(name,phone=false){
  const context=await browser.newContext({viewport:phone?{width:844,height:390}:{width:1366,height:768},hasTouch:phone,offline:true})
  const page=await context.newPage()
  page.on('pageerror',e=>{errors.push(String(e));console.error('pageerror',e.message)})
  page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())})
  page.on('console',m=>{if(m.type()==='error') console.error('console',m.text().slice(0,180))})
  page.setDefaultTimeout(35000)
  const hit=async s=>{const node=page.locator(s).first();if(phone)await node.tap();else await node.click()}
  const see=async s=>page.locator(s).first().waitFor({state:'visible'})
  const shot=async tag=>{
    await page.waitForTimeout(400)
    await page.screenshot({path:decodeURIComponent(new URL(name+'-'+tag+'.jpg',out).pathname).replace(/^\/(?=[A-Za-z]:)/,''),type:'jpeg',quality:91})
    console.log(name,tag,(await page.locator('body').innerText()).slice(0,115).replaceAll('\n',' '))
  }
  const pause=()=>hit('.dc-orders [aria-label="暂停"]')
  const exit=()=>hit('.dl-pause button:has-text("保存并返回")')
  const clock=()=>page.locator('.dc-tug time').innerText()
  const play=async()=>{
    await hit('.dl-actions button:has-text("AI")')
    await see('.dc-pilot[aria-pressed="true"]')
    await hit('.dc-orders [aria-label*="战斗速度"]')
    await hit('.dc-orders [aria-label*="战斗速度"]')
    await see('.dc-orders [aria-label*="3×"]')
  }
  try {
    await page.goto(input.href)
    await see('.dl-banner')
    await shot('title')
    await hit('.dl-links button:last-child');await hit('.dl-settings input[type=checkbox] >> nth=1')
    await hit('.dl-head button')
    await hit('.dl-banner nav button:has-text("故事战役")')
    await shot('factions')
    await hit(phone?'.dl-army[data-side="1"]':'.dl-army[data-side="0"]')
    await shot('atlas')
    await hit('.dc-atlas .dl-gold')
    await shot('orders')
    await play()
    await see('.dc-toasts .dc-deed')
    await page.waitForTimeout(5000)
    await shot('line')
    await hit('.dc-pilot')
    await see('.dc-pilot[aria-pressed="false"]')
    await pause()
    const money=await page.locator('.dc-purse b').first().innerText(),time=await clock()
    await hit('.dl-pause button:text-is("存档")')
    await hit('.dl-pause button:has-text("手动位 1")')
    await hit('.dl-pause button:has-text("确认写入")')
    await see('.dl-pause [role=status]')
    await exit()
    await see('.dl-banner')
    await page.reload()
    await hit('.dl-banner nav button:has-text("读取存档")')
    await see('.dl-saves button')
    await shot('saves')
    await hit('.dl-saves button:has-text("手动位")')
    await see('.dl-pause')
    assert.equal(await clock(),time)
    assert.equal(await page.locator('.dc-purse b').first().innerText(),money)
    await hit('.dc-pilot')
    await hit('.dc-resume')
    await page.waitForTimeout(4200)
    await shot('battle')
    if(phone || process.argv.includes('quick')){
      await pause()
      for(let i=0;i<11;i++)await hit('.dc-army')
      await see('.dc-assisted')
      await exit()
      await hit('.dl-links button:nth-child(2)');await see('.dcx-list');await shot('codex')
      await hit('.dcx-top button');await hit('.dl-tools button');await shot('english')
    } else {
      const cdp=await context.newCDPSession(page)
      for(let i=0;i<18&&await page.locator('.dc-canvas').count();i++){
        const sample=await page.evaluate(()=>new Promise(resolve=>{
          const start=performance.now()
          let frames=0
          function frame(t){frames++;if(t-start>3200)resolve({clock:document.querySelector('.dc-tug time')?.textContent,fps:+(frames*1000/(t-start)).toFixed(1),heap:performance.memory?.usedJSHeapSize});else requestAnimationFrame(frame)}
          requestAnimationFrame(frame)
        }))
        profile.push({...sample,...await cdp.send('Memory.getDOMCounters')})
        if(i===2&&sample.clock)await shot('charge')
      }
      await page.locator('[data-page=review]').waitFor({timeout:300000})
      await shot('review')
      await hit('button:has-text("主菜单")')
      await hit('.dl-links button:first-child')
      await page.locator('.dcx-controls select').selectOption('claim')
      await hit('.dcx-list button')
      await hit('.dcx-primary');await hit('.dcx-primary')
      await see('.dcx-primary:has-text("卸下")')
      await shot('hall')
      await hit('.dcx-top button')
      await hit('.dl-links button:nth-child(2)')
      await page.locator('.dcx-controls select').selectOption('open')
      await hit('.dcx-list button')
      await shot('codex')
    }
  } catch(error){await shot('failed').catch(()=>{});throw error}
  finally {await context.close()}
}
try {
  if(!process.argv.includes('mobile'))await check('desktop')
  if(!process.argv.includes('desktop'))await check('phone',true)
  assert.deepEqual(errors,[])
  assert.deepEqual(external,[])
} finally {
  console.log(JSON.stringify({errors,external,profile}))
  await writeFile(new URL('acceptance-'+(process.argv[2]||'all')+'.json',out),JSON.stringify({errors,external,profile},null,2))
  await browser.close()
}
