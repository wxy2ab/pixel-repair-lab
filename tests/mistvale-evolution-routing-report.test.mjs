import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {test} from 'node:test'
import {chromium} from '@playwright/test'
import {build,project,target} from '../scripts/mistvale-evolution-routing-report.mjs'

test('paired experimental report works offline with seat filters',async t=>{
  if(!existsSync(target))return t.skip('No local paired experiments')
  const data=project()
  assert.deepEqual(build({verify:true}).seats,[216,216,128])
  let browser
  const channels=process.env.PLAYWRIGHT_CHANNEL?[process.env.PLAYWRIGHT_CHANNEL]:[undefined,'chrome','msedge']
  for(const channel of channels){
    try{browser=await chromium.launch({channel});break}
    catch(err){if(!/executable doesn't exist|distribution .* is not found/i.test(err.message))throw err}
  }
  if(!browser)return t.skip('Local Chromium unavailable')
  t.after(()=>browser.close())
  const page=await browser.newPage({offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  await page.goto(pathToFileURL(target).href)
  for(const [i,s] of data.entries()){
    await page.selectOption('#study',String(i))
    for(const n of [0,2,3,4]){
      await page.selectOption('#players',String(n))
      const rows=s.rows.filter(r=>!n||n===r[2])
      const keep=rows.filter(r=>r[3].every(t=>t[0]!==0))
      await page.selectOption('#filter','all')
      assert.equal(await page.locator('#rows tr').count(),rows.length)
      assert.equal(await page.locator('#stats tr').count(),s.labels.length)
      const stats=await page.locator('#stats').textContent()
      await page.selectOption('#filter','none')
      assert.equal(await page.locator('#rows tr').count(),keep.length)
      assert.equal(await page.locator('#stats').textContent(),stats)
      assert.match(await page.locator('#gap').textContent(),/95%/)
    }
  }
  await page.setViewportSize({width:390,height:844})
  assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),true)
  assert.deepEqual(errors,[])
})
