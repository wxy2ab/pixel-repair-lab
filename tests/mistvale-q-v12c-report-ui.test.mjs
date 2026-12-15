import test from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {schedule} from '../scripts/mistvale-v12c-maps.mjs'
import {page as render} from '../scripts/report-mistvale-v12c.mjs'

function log(split){
  return schedule(split).map((g,i)=>JSON.stringify({...g,
    result:{winner:i%3?0:null,reason:i%3?'expedition':'timeout',rounds:39,
      losses:Array(g.config.sides??2).fill(23)}
  })).join('\n')
}

test('Offline report supports touches, paired comparisons and narrow bilingual layouts',async t=>{
  const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'})
  t.after(()=>browser.close())
  const page=await browser.newPage({offline:true,hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()))
  if(process.env.MISTVALE_BUNDLE==='1')await page.goto(new URL('../release/Mistvale-V12.3.html',import.meta.url).href)
  else await page.setContent(render(log('test'),log('baseline')))
  await page.locator('#rules').tap()
  if(process.env.MISTVALE_BUNDLE==='1'){
    await page.locator('#seaTitle').tap()
    assert.equal(await page.locator('#seaRows tbody tr').count(),5)
    assert.match(await page.locator('#seaRows').innerText(),/\/ 80/)
  }
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:790})
    for(const n of [2,3,4]){
      await page.locator('#nav button[value="'+n+'"]').tap()
      const count=()=>page.locator('#maps .match').count()
      await page.locator('#reset').tap()
      const all=schedule('test').filter(g=>(g.config.sides??2)===n)
      assert.equal(await count(),all.length)
      await page.locator('#fog').selectOption('all')
      await page.locator('#budget').selectOption('1+1')
      const expected=all.filter(({config:c})=>c.fog==='all'&&c.townLimits?.actions===1).length
      assert.equal(await count(),expected)
      for(const [group,version] of [['paired','V12.2'],['direct','V11']]){
        await page.locator('#'+group).tap()
        await page.locator('#language').tap()
        assert.equal(await count(),expected)
        assert.equal(await page.locator('#budget').inputValue(),'1+1')
        assert.equal(await page.locator('#breakdown tbody tr').count(),7)
        for(const id of ['breakdown','scenarios']){
          assert.equal(await page.locator('#'+id+' thead th').nth(2).textContent(),version)
        }
        const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
          'button,th,td,article,.match,.panel,details'
        )].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.tagName+' '+n.className))
        assert.deepEqual(overflow,[],'overflow at '+width+'px')
        assert.deepEqual(errors,[])
      }
    }
  }
})
