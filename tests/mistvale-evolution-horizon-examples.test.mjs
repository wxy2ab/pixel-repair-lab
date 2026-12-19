import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {home} from '../scripts/mistvale-evolution-horizon-games.mjs'
import {reason,render,report} from '../scripts/mistvale-evolution-horizon-examples.mjs'

test('only valid training prefixes can be requested and embedded data cannot terminate the script',()=>{
  for(const count of [0,-1,25,1.5,'1',NaN])assert.throws(()=>report({count,verify:true}))
  const html=render({label:'</script><img src="file:"> '})
  assert.equal(html.match(/<\/script>/g).length,1)
  assert.ok(!html.includes('<img'))
})

test('each rationale describes the corresponding decision-time evidence',()=>{
  const before={attack:18,company:2,block:2,exposure:12,cooperation:5}
  const after={attack:14,company:3,block:15,exposure:7.426,cooperation:9}
  assert.match(reason({style:'hold',gain:4.54,before,after}),/要道评分 2 → 15.*12 → 7.43/)
  assert.match(reason({style:'support',gain:10,before,after}),/协作评分 5 → 9/)
  const group={front:2,bow:3,magic:0}
  assert.match(reason({before:group,after:{...group,magic:1},triosBefore:0,reason:'vacancy'}),/补空缺.*2 \/ 3 \/ 1/)
  assert.match(reason({direction:'hireHero',guard:true,screens:0,shooters:4,reach:1,heal:0}),/能承担前排/)
  assert.match(reason({reason:'surplus',shortfall:3}),/3 单位/)
  assert.match(reason({reason:'supply',danger:true,missing:14,shortfall:2}),/缺 14 点生命/)
  for(const k of ['income','secure-upgrade'])
    assert.match(reason({reason:k,gain:2.3,goldGain:2,payback:5}),/预计 5 回合/)
  assert.throws(()=>reason({reason:'invented'}))
})

const file=join(home,'七案同局-前1块.html')
test('offline first block keeps all controls, shows the actual timeline, and filters combinations',
  {skip:!existsSync(file)},async t=>{
    let browser
    for(const channel of [undefined,'chrome','msedge']){
      try{browser=await chromium.launch({channel});break}catch{}
    }
    if(!browser)return t.skip('Chromium unavailable')
    t.after(()=>browser.close())
    const page=await browser.newPage({offline:true})
    const errors=[]
    page.setDefaultTimeout(5000)
    page.on('pageerror',err=>errors.push(String(err)))
    page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
    await page.goto(pathToFileURL(file).href)
    const count=()=>page.locator('#board option').count()
    assert.equal(await count(),9)
    assert.equal(await page.locator('#statistics tr').count(),7)
    assert.match(await page.innerText('#head'),/58 次方案实战/)
    assert.match(await page.innerText('#analysis'),/偏移 174/)
    await page.click('[data-arm=hire]')
    assert.equal(await page.locator('#analysis article').count(),3)
    assert.match(await page.innerText('#analysis article:first-of-type'),/-12 金 · -2 石材 · -2 金属，余 142 金/)
    await page.click('[data-arm=reserve]')
    assert.equal(await page.locator('#analysis article').count(),0)
    assert.match(await page.innerText('#analysis'),/没有符合条件/)
    await page.selectOption('#base','loss')
    assert.equal(await count(),6)
    await page.selectOption('#criterion','flip')
    assert.equal(await count(),3)
    for(const a of ['hold','support','growth','reserve','escort'])await page.uncheck('#arms input[value='+a+']')
    await page.selectOption('#match','all')
    assert.equal(await count(),1)
    assert.equal(await page.locator('#analysis tbody tr').count(),3)
    await page.click('#reset')
    await page.click('#next')
    assert.match(await page.innerText('#analysis h2:first-child'),/图 0 · 席 1/)
    assert.equal(await count(),9)
    await page.setViewportSize({width:375,height:720})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375)
    assert.deepEqual(errors,[])
  })
