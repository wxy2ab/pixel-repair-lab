import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {staging} from '../scripts/mistvale-evolution-duty-precontact.mjs'
import {compareLine} from '../scripts/mistvale-evolution-march-factor.mjs'
import {target} from '../scripts/mistvale-evolution-march-view.mjs'

test('hold only a healthy forecast pair outside immediate movement and skill risk',()=>{
  const M={v4Visible:v=>v,distance:(a,b)=>Math.abs(a.x-b.x),stats:u=>({hp:30,mp:2,reach:1}),
    abilities:()=>['ice'],skills:{ice:{kind:'attack',reach:5,spCost:2}},skillPoints:u=>u.sp}
  const order={round:7,completed:true,forecast:true,plan:{gun:1,guard:2}}
  const v={round:7,units:[{id:1,x:0,side:0,hp:30},{id:2,x:1,side:0,hp:18},{id:3,x:7,side:1,sp:1,hp:25}]}
  assert.equal(staging(M,v,order),true)
  for(const patch of [{completed:false},{round:6},{forecast:false}])assert.equal(staging(M,v,{...order,...patch}),false)
  v.units[2].sp=2
  assert.equal(staging(M,v,order),false)
  v.units[2].x=12
  v.units[1].hp=17
  assert.equal(staging(M,v,order),false)
})
test('tandem must match all earlier orders even when resources were changed',()=>{
  const trace=[[2,5,'build'],[1,6,'move'],[2,6,'end']]
  assert.equal(compareLine({trace},{trace,events:[]}),false)
  const b=structuredClone(trace)
  b[2][2]='move'
  const events=[{stage:'tandemRear',offset:2}]
  assert.equal(compareLine({trace},{trace:b,events}),true)
  assert.throws(()=>compareLine({trace},{trace:b,events:[]}))
  b[1][2]='attack'
  assert.throws(()=>compareLine({trace},{trace:b,events}))
})
test('offline paired review selects a real map, both resource schedules and the original orders',
  {skip:!existsSync(target)&&'Optional training archive not present',timeout:120000},async t=>{
    let browser
    for(const channel of [process.env.PLAYWRIGHT_CHANNEL,'chrome','msedge']){
      try{browser=await chromium.launch({channel});break}
      catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
    }
    if(!browser)return t.skip('No installed Chromium-compatible browser')
    t.after(()=>browser.close())
    const page=await browser.newPage({offline:true,viewport:{width:390,height:844}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(target).href)
    assert.equal(await page.locator('#map option').count(),69)
    assert.equal(await page.locator('tbody tr').count(),9)
    assert.equal(await page.locator('#map').inputValue(),'6-36')
    assert.equal(await page.locator('tr.selected .win').count(),1)
    assert.equal(await page.locator('tbody tr').first().locator('td').nth(5).textContent(),'4')
    await page.getByRole('button',{name:'只改资源',exact:true}).click()
    assert.equal(await page.locator('tr.selected td').nth(4).textContent(),'6')
    assert.ok((await page.locator('section').nth(1).textContent()).includes('durn'))
    await page.selectOption('#map','8-11')
    await page.getByRole('button',{name:'侧翼牵制',exact:true}).click()
    assert.equal(await page.locator('tr.selected .win').count(),1)
    await page.click('#lang')
    assert.equal(await page.locator('#orders').textContent(),'Flank')
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    assert.deepEqual(errors,[])
  })
