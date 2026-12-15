import test from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {schedule} from '../scripts/mistvale-v12d-maps.mjs'
import {page as render} from '../scripts/report-mistvale-v12d.mjs'

const jobs=schedule('test')
function mock(prior){
  return jobs.map((g,i)=>{
    const n=g.config.sides??2,winner=i%5===2?null:(g.seat+(prior?1:i%3))%n
    return JSON.stringify({...g,openingHash:'a'.repeat(64),terrainHash:'b'.repeat(64),result:{
      winner,reason:winner===null?'timeout':'expedition',rounds:38,losses:Array(n).fill(24)}})
  }).join('\n')
}
test('V12.4 offline report shows all focal groups and keeps filters on narrow touch screens',async t=>{
  const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'})
  t.after(()=>browser.close())
  const page=await browser.newPage({offline:true,hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()))
  if(process.env.MISTVALE_BUNDLE==='1')await page.goto(new URL('../release/Mistvale-V12.4.html',import.meta.url).href)
  else await page.setContent(render(mock(false),mock(true)))
  const at=id=>page.locator('#'+id)
  await at('method').tap()
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:812})
    for(const group of ['tide3','tide4','dusk4','duel']){
      const set=jobs.filter(g=>g.group===group)
      const button=page.locator('#specials button[value="'+group+'"]')
      await button.tap()
      assert.equal(await button.getAttribute('aria-pressed'),'true')
      const first=await button.locator('strong').boundingBox(),delta=await button.locator('em').boundingBox()
      assert.ok(delta.x>=first.x+first.width+4||delta.y>=first.y+first.height-1)
      assert.match(await at('subtitle').innerText(),new RegExp(' '+set.length+' 局'))
      assert.equal(await page.locator('#totals .panel').count(),3)
      assert.equal(await at('race').inputValue(),group==='duel'?'':group==='dusk4'?'1':'4')
      assert.equal(await at('victory').inputValue(),group==='tide3'?'eliminate':'')
      for(const lang of ['en','zh-CN']){
        await at('language').tap()
        assert.equal(await page.locator('html').getAttribute('lang'),lang)
        assert.equal(await at('races').locator('thead th').nth(2).innerText(),group==='duel'?'V12.2':'V12.3')
        const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
          'button,th,td,article,.match,.panel,details')].filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+1)
          .map(n=>n.tagName+' '+n.className+' '+n.textContent.slice(0,60)))
        assert.deepEqual(overflow,[],'overflow at '+width+'px')
      }
    }
    await at('fog').selectOption('all')
    await at('budget').selectOption('1+1')
    const expected=jobs.filter(({group,config:c})=>group==='duel'&&c.fog==='all'&&c.townLimits?.actions===1)
    assert.match(await at('subtitle').innerText(),new RegExp(' '+expected.length+' 局'))
    await at('language').tap()
    assert.equal(await at('budget').inputValue(),'1+1')
    assert.equal(await at('fog').inputValue(),'all')
    await at('language').tap()
    await at('seed').fill(String(expected[0].config.seed))
    assert.equal(await page.locator('.match').count(),2)
    await at('seed').fill('000')
    assert.ok(await at('empty').isVisible())
    await at('reset').tap()
    await at('more').tap()
    assert.equal(await page.locator('#records article').count(),24)
    await page.locator('#sides button[value="3"]').tap()
    await at('mode').selectOption('city')
    await at('victory').selectOption('eliminate')
    await at('result').selectOption('lost')
    assert.doesNotMatch(await at('tables').innerText(),/NaN|Infinity/)
    assert.deepEqual(errors,[])
  }
})
