import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {distance,compare,prepare,render,report} from '../scripts/mistvale-evolution-rendezvous-report.mjs'
import {offline} from './mistvale-browser.mjs'

const point=(x,y=1)=>({x,y})
test('odd columns, physical seat wraparound, both endpoints and exact radius',()=>{
  assert.equal(distance(point(1),point(2,2)),1)
  assert.equal(distance(point(1),point(2,0)),2)
  const z={side:2,own:point(2),foe:point(0)}
  const a={other:1,own:point(2,4),foe:point(0,2)}
  assert.deepEqual(compare(z,a,3,4),{own:3,foe:1,error:3,right:true,hit:true})
  assert.equal(compare(z,{...a,other:0},3,4).hit,false)
  assert.equal(compare(z,{...a,foe:point(0,5)},3,4).hit,false)
  assert.equal(compare(z,null,3,4),null)
})

function sample(change=()=>{}){
  const unit={...point(0),id:1,side:0,hp:18,maxHp:20,reach:3,role:'bow'}
  const s={w:4,h:2,tiles:['..??','..??'],players:3,fog:1,round:3,units:[unit],seed:'private'}
  const keys={i:34,seat:2,id:'34/2'}
  const observed={plan:{group:'dev-10'},seal:{},rows:[{...keys,frames:[
    {offset:5,observation:s},{offset:12,observation:{...s,round:4,tiles:['....','....']}}
  ]}]}
  // The attacking physical seat 0 moves before seat 2 in nominal round 4.
  const zone={kind:'track',side:1,own:point(1),foe:point(2),init:.1,step:1,score:.4}
  const prediction={chance:.76,zones:[zone,{...zone,score:.41,kind:'home',side:2}]}
  const actual={offset:11,round:4,step:1,other:0,initiated:false,kind:'attack',own:point(1),foe:point(3)}
  const rows=[{...keys,offset:5,players:3,fog:1,round:3,actual,prediction}]
  change(rows,s)
  return prepare(observed,{rows,summary:{data:digest(rows)}})
}

test('public data has no future fields, does not uncover unknown tiles, and retains model order',()=>{
  const normal=sample(),other=sample(rows=>{rows[0].actual=null})
  assert.deepEqual(normal.decisions,other.decisions)
  assert.deepEqual(normal.strips,['..??'])
  assert.equal(normal.decisions[0].zones[0].score,.4)
  assert.equal(normal.decisions[0].zones[1].score,.41)
  assert.equal(normal.truth[0].other,0)
  assert.doesNotMatch(JSON.stringify(normal),/private/)
  assert.equal(render({...normal,extra:'</script><img src="bad">'}).match(/<\/script>/g).length,1)
})

test('reject orphan or repeated observations, leaked units, invalid probabilities and shifted labels',()=>{
  for(const mutate of [
    rows=>rows.push(rows[0]),
    rows=>rows[0].offset++,
    rows=>rows[0].seat--,
    (_,s)=>s.units[0].x=3,
    rows=>rows[0].actual.step=2,
    rows=>rows[0].actual.own.x=4,
    rows=>rows[0].prediction.zones[0].score=2
  ])assert.throws(()=>sample(mutate))
})

const entry=new URL('../training/mistvale/evolution/encounters/遭遇点预测.html',import.meta.url)
test('offline dev-10 report binds 1,289 frames to frozen forecasts and separates result-only controls',
  {skip:!existsSync(entry)&&'Optional archived dev-10 release missing',timeout:120000},async t=>{
    const {file,frames,contacts}=await report({verify:true})
    assert.deepEqual([frames,contacts],[1289,538])
    const page=await offline(t)
    if(!page)return
    await page.goto(pathToFileURL(file).href)
    const text=id=>page.locator('#'+id).innerText()
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.match(await text('metrics'),/146\/538.*230\/538/)
    assert.match(await text('actual'),/我方偏差 4 格.*敌方偏差 3 格/s)
    await page.selectOption('#lead','early')
    assert.match(await text('metrics'),/79\/322.*131\/322/)
    assert.equal(await page.locator('#real g').count(),2)
    await page.locator('[data-zone="1"]').click()
    const projection=()=>page.evaluate(()=>['land','estimate','headline','zones'].map(id=>document.getElementById(id).innerHTML))
    const original=await projection()
    await page.check('#hide')
    assert.deepEqual(await projection(),original)
    for(const field of ['#lead','#error']){
      assert.ok(await page.isDisabled(field))
      assert.equal(await page.inputValue(field),'')
    }
    for(const id of ['real','table','actual'])assert.equal(await page.locator('#'+id).textContent(),'')
    assert.equal(await page.locator('#distribution').isVisible(),false)
    await page.uncheck('#zonesOn')
    assert.equal(await page.locator('#estimate').isVisible(),false)
    await page.check('#zonesOn')
    await page.uncheck('#hide')
    assert.deepEqual(await projection(),original)
    await page.selectOption('#order','prob')
    await page.selectOption('#limit','1')
    assert.equal(await page.locator('#estimate circle').count(),2)
    await page.selectOption('#limit','2')
    assert.equal(await page.locator('#estimate circle').count(),4)
    await page.selectOption('#lead','0')
    assert.match(await text('actual'),/窗口内未交锋/)
    assert.equal(await page.locator('#real g').count(),0)
    await page.selectOption('#lead','')
    await page.selectOption('#players','4')
    await page.selectOption('#fog','1')
    await page.selectOption('#error','wrong')
    assert.match(await text('scene'),/4 方 · 有雾/)
    await page.selectOption('#order','model')
    assert.match(await text('actual'),/对手阵营不符/)
    await page.setViewportSize({width:355,height:820})
    await page.selectOption('#zoom','300')
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    await page.fill('#query','not-a-board')
    assert.equal(await page.locator('#viewer').isVisible(),false)
  })
