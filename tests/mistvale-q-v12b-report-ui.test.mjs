import test from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'

test('The portable V12.2 results work from disk on touch screens and desktop',async t=>{
  const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'})
  t.after(()=>browser.close())
  const page=await browser.newPage({offline:true,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()))
  await page.goto(new URL('../release/Mistvale-V12.2.html',import.meta.url).href)
  await page.locator('#extra').tap()
  assert.equal(await page.locator('#breakdown tr').count(),7)
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:810})
    for(const n of [2,3,4]){
      await page.locator('#nav button[value="'+n+'"]').tap()
      const count=()=>page.locator('#maps .match').count()
      await page.locator('#reset').tap()
      assert.equal(await count(),[0,0,96,72,96][n])
      await page.locator('#fog').selectOption('all')
      await page.locator('#budget').selectOption('1+1')
      if(n>2){
        await page.locator('#mode').selectOption('city')
        await page.locator('#victory').selectOption('eliminate')
      }
      const expected=n===2?64:n*3
      assert.equal(await count(),expected)
      for(let i=0;i<2;i++){
        await page.locator('#language').tap()
        assert.equal(await count(),expected)
        assert.equal(await page.locator('#budget').inputValue(),'1+1')
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
        assert.ok(overflow<=1,'page overflowed by '+overflow+'px at '+width)
      }
    }
  }
  assert.deepEqual(errors,[])
})
