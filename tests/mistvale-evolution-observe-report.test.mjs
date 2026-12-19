import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {folder} from '../scripts/mistvale-evolution-observe-fit.mjs'
import {dataset,explain,render} from '../scripts/mistvale-evolution-observe-report.mjs'

test('contributions use the fitted transform, retain all terms and display the largest absolute effects',()=>{
  const terms={'original':[0,1,2],'budget/gold':[8,2,1],'space/ownReach':[1,1,.125],
    'space/ownCover':[3,2,1],'space/enemyReach':[1,1,.5]}
  const x={original:1,'budget/gold':12,'space/ownReach':3,'space/enemyReach':2}
  const a=explain({terms},x)
  assert.deepEqual(a.groups,{original:2,budget:3,space:-2.25})
  assert.equal(a.score,2.75)
  assert.deepEqual(a.items.space.map(t=>[t.key,t.effect]),[['space/ownCover',-3],['space/enemyReach',.5]])
  assert.equal(a.items.budget[0].name,'金币')
  assert.throws(()=>explain({terms},{...x,original:NaN}))
})

test('reject malformed batch requests and prevent embedded data from closing the script',()=>{
  for(const indices of [[],[0],[1,1],[1.5],['1']])assert.throws(()=>dataset(indices),/distinct/)
  const html=render({text:'</script><img src="file:"> '})
  assert.equal(html.match(/<\/script>/g).length,1)
  assert.ok(!html.includes('<img'))
})

const file=join(folder(1),'dev-1-2','局势观察对照.html')
test('offline development report filters real paired outcomes on desktop and mobile',
  {skip:!existsSync(file)},async t=>{
    let browser
    for(const channel of [undefined,'chrome','msedge']){
      try{browser=await chromium.launch({channel});break}catch{}
    }
    if(!browser)return t.skip('Chromium unavailable')
    t.after(()=>browser.close())
    const p=await browser.newPage({offline:true,viewport:{width:1200,height:950}})
    p.setDefaultTimeout(5000)
    const errors=[]
    p.on('pageerror',err=>errors.push(String(err)))
    p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
    await p.goto(pathToFileURL(file).href)
    const count=()=>p.locator('#list button').count()
    assert.equal(await count(),216)
    assert.match(await p.innerText('#overviewRows'),/69 · 31.9%.*75 · 34.7%.*77 · 35.6%/)
    assert.equal(await p.locator('#detail .piece').count(),4)
    assert.match(await p.innerText('#detail .decision'),/要塞.*圣泉/)
    await p.click('#detail summary')
    assert.equal(await p.locator('#detail details tbody tr').count(),4)
    await p.selectOption('#difference','flip')
    assert.equal(await count(),32)
    await p.click('[data-ref=legacy]')
    assert.equal(await count(),4)
    await p.click('#next')
    assert.match(await p.innerText('#detail h2'),/图 71 · 席 3/)
    await p.selectOption('#players','2')
    assert.equal(await count(),2)
    await p.selectOption('#mode','经营')
    assert.equal(await count(),1)
    await p.selectOption('#difference','loss')
    assert.equal(await count(),0)
    await p.click('#reset')
    await p.selectOption('#family','无分歧')
    assert.equal(await count(),69)
    assert.match(await p.innerText('#detail'),/没有打分/)
    await p.click('#reset')
    await p.setViewportSize({width:375,height:760})
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),375)
    assert.deepEqual(errors,[])
  })
