import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {project,render} from '../scripts/mistvale-evolution-rank-report.mjs'

const root=new URL('../training/mistvale/evolution/rank/',import.meta.url)
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',root),'utf8'))
function data(){
  return [read('summary'),read('dev/batch-0/summary'),read('dev/batch-0/config'),read('confirmed/summary'),
    read('growth/summary'),read('robust/summary'),read('transfer/river-9/summary')]
}
test('distribution view matches both frozen panels and rejects a changed reference',()=>{
  const args=data()
  const output=render(project(...args))
  assert.equal(output,readFileSync(new URL('策略分布.html',root),'utf8'))
  assert.doesNotMatch(output,/https?:|<script[^>]+src=/)
  args[1].rows[0].results.base.win=false
  assert.throws(()=>project(...args))
  const other=data()
  other[0].rows[0].count++
  assert.throws(()=>project(...other))
})
test('offline report filters game counts and preserves matched comparisons',async t=>{
  const channels=process.env.PLAYWRIGHT_CHANNEL?[process.env.PLAYWRIGHT_CHANNEL]:[undefined,'chrome','msedge']
  let browser
  for(const channel of channels){
    try{browser=await chromium.launch({channel});break}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  assert.ok(browser)
  t.after(()=>browser.close())
  const page=await browser.newPage({offline:true,viewport:{width:390,height:780}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(new URL('策略分布.html',root).href)
  const rows=page.locator('#rows tr')
  assert.equal(await rows.count(),108)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  assert.deepEqual(await page.locator('#summary strong').allTextContents(),['31.5%','29.6%','25.0%','27.8%'])
  await page.selectOption('#part','city')
  assert.equal(await rows.count(),54)
  await page.click('#train')
  assert.equal(await rows.count(),161)
  await page.check('#differences')
  assert.equal(await rows.count(),18)
  assert.match(await page.innerText('#count'),/161/)
  await page.selectOption('#part','7')
  assert.equal(await rows.count(),5)
  await page.selectOption('#players','2')
  assert.match(await page.innerText('#count'),/图/)
  await page.click('#repeat')
  assert.equal(await rows.count(),72)
  await page.selectOption('#part','51')
  assert.equal(await rows.count(),18)
  await page.click('#next')
  assert.equal(await rows.count(),51)
  await page.check('#differences')
  assert.equal(await rows.count(),15)
  assert.deepEqual(errors,[])
})
