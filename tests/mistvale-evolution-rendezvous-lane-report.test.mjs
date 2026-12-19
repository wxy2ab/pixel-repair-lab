import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {project,report} from '../scripts/mistvale-evolution-rendezvous-lane-report.mjs'
import {offline} from './mistvale-browser.mjs'

test('only reconstruct a route for a lane hypothesis, keeping fog and observer labels',()=>{
  const s={w:5,h:1,players:2,tiles:['.???k'],units:[{type:'leader',x:0,y:0,side:0}],homes:[{x:4,y:0,side:1}]}
  const raw=structuredClone(s)
  const z={kind:'lane',side:1,own:{x:1,y:0},foe:{x:3,y:0},score:.5,step:3,init:.4}
  const forecast=f=>project(s,{chance:.2,zones:[{...z,...f}]})
  const p=forecast({})
  assert.equal(p.zones[0].kind,'按地形绕行')
  assert.deepEqual(p.routes[1].map(t=>t.x),[0,1,2,3,4])
  assert.deepEqual(s,raw)
  assert.deepEqual(forecast({kind:'away'}).routes,{})
  for(const f of [{side:2},{step:6},{score:NaN},{kind:'fake'},{own:{x:0,y:0}}])
    assert.throws(()=>forecast(f))
})

const release=new URL('../training/mistvale/evolution/encounters/遭遇点预测-路线.html',import.meta.url)
test('offline paired forecasts retain the same fog, occupants and clash when switching versions',
  {timeout:120000,skip:!existsSync(release)&&'Optional dev-10 lane release missing'},async t=>{
    const {file,frames,contacts}=await report({verify:true})
    assert.deepEqual([frames,contacts],[1289,538])
    const p=await offline(t)
    if(!p)return
    await p.goto(pathToFileURL(file).href)
    assert.equal(await p.evaluate(()=>navigator.onLine),false)
    const text=id=>p.locator('#'+id).innerText()
    const markup=id=>p.locator('#'+id).innerHTML()
    assert.match(await text('metrics'),/189\/538.*276\/538/)
    assert.match(await text('swing'),/146 → 189.*新增 77 · 回退 34.*230 → 276/s)
    const map=await markup('land'),actual=await markup('real'),scene=await text('headline'),newer=await markup('shown')
    assert.match(scene,/360.*第 12 回合/)
    assert.equal(await p.locator('#shadow rect').count(),4)
    assert.equal(await p.locator('#routeLine polyline').count(),2)
    await p.click('[data-model="0"]')
    assert.equal(await markup('land'),map)
    assert.equal(await markup('real'),actual)
    assert.equal(await text('headline'),scene)
    assert.notEqual(await markup('shown'),newer)
    assert.equal(await markup('routeLine'),'')
    await p.click('[data-model="1"]')
    assert.equal(await markup('shown'),newer)
    await p.uncheck('#overlay')
    assert.equal(await markup('shadow'),'')
    await p.check('#overlay')
    await p.selectOption('#lead','early')
    assert.match(await text('metrics'),/103\/322.*159\/322/)
    assert.match(await text('swing'),/79 → 103.*新增 46 · 回退 22.*131 → 159/s)
    for(const [tag,n] of [['gain',46],['drop',22]]){
      await p.selectOption('#error',tag)
      assert.match(await text('count'),new RegExp('/ '+n+' 帧'))
      assert.match(await p.locator('[data-model="0"]').innerText(),tag==='gain'?/未命中|对手不符/:/格\s+命中/)
      assert.match(await p.locator('[data-model="1"]').innerText(),tag==='drop'?/未命中|对手不符/:/格\s+命中/)
    }
    const before=await markup('land')
    await p.check('#hide')
    assert.equal(await markup('land'),before)
    for(const id of ['swing','real','actual','table'])assert.equal(await markup(id),'')
    assert.doesNotMatch(await text('versions'),/偏差|我偏|命中|对手不符/)
    await p.selectOption('#limit','3')
    await p.selectOption('#order','prob')
    await p.click('[data-model="0"]')
    assert.equal(await markup('land'),before)
    assert.equal(await markup('real'),'')
    await p.setViewportSize({width:360,height:810})
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  })
