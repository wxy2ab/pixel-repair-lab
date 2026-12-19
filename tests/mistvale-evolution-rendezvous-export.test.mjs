import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import test from 'node:test'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {setup,load} from '../scripts/mistvale-evolution-routing-games.mjs'
import {shared} from '../scripts/mistvale-evolution-reactive-format.mjs'
import {adaptiveDriver} from '../scripts/mistvale-evolution-adaptive-driver.mjs'
import {mode,gate,dir as archive} from '../scripts/mistvale-evolution-rendezvous-gate.mjs'
import {modelHash,portable,render,selector,target,dir} from '../scripts/mistvale-evolution-rendezvous-export.mjs'
import {offline} from './mistvale-browser.mjs'

const model=JSON.parse(readFileSync(join(archive,'model.json'),'utf8'))
const source=f=>f.toString().replaceAll('\r\n','\n')
test('the separate browser experiment embeds both frozen functions and full model identity',()=>{
  const receipt=portable({verify:true})
  const html=readFileSync(target,'utf8').replaceAll('\r\n','\n')
  assert.deepEqual(receipt,JSON.parse(readFileSync(join(dir,'portable.json'),'utf8')))
  assert.equal(digest(model),modelHash)
  assert.equal(receipt.html,digest(html))
  for(const f of [mode,gate,selector()])assert.ok(html.includes(source(f)))
  assert.ok(html.includes(receipt.title.zh)&&html.includes(receipt.note.zh))
  assert.ok(html.includes(receipt.title.en)&&html.includes(receipt.note.en))
  assert.ok(!html.includes('<!-- mistvale-v13-auto-model -->'))
  assert.ok(!html.includes('routing/dev/'))
  assert.throws(()=>render({...model,source:'altered'}),/Changed frozen/)
  assert.throws(()=>selector()({gate:{version:0}},()=>0),/Unexpected rendezvous/)
})

// Replay a public prefix from an existing FFA, checking the Node controller
// at every own command before consuming the sealed command. No new games.
function fixture(M,env,i,accept,until){
  const task=env.input.tasks.find(t=>t.i===i&&t.seat===0)
  const {row:{config,terrain},pool}=env.input.load(task)
  assert.equal(config.fog,'off')
  const {data:{base,shared:other}}=load(env,task)
  const first=other.menus.find(t=>t.choice)
  assert.equal(mode(task.players,first.kind,first.plans,first.choice),accept)
  const expected=accept?other:base
  assert.notDeepEqual(other.trace[first.offset],base.trace[first.offset])
  assert.equal(first.round,2)
  const replay=open(config)
  try{
    const choose=gate(shared(model.shared),task.players)
    const p={memory:{},weights:pool.champion},views=[],orders=[]
    const layout=M.mapOf(replay.view())
    assert.equal(digest(layout.tiles),terrain)
    assert.equal(replay.s.rng>>>0,expected.combat)
    let driver,seen,at
    for(const [offset,[seat,round,action]] of expected.trace.entries()){
      if(round>until)break
      assert.equal(replay.side,seat)
      assert.equal(replay.s.round,round)
      if(!seat){
        const v=replay.view()
        v.config.seed=0
        if(offset===first.offset)at=orders.length
        views.push(structuredClone(v))
        if(seen!==round){
          seen=round
          driver=adaptiveDriver(M,M.v1313Turn,v,p,choose)
        }
        const chosen=driver.next(v)
        assert.deepEqual(JSON.parse(JSON.stringify(chosen)),action)
        orders.push(action)
      }
      replay.act(structuredClone(action))
    }
    assert.equal(seen,until)
    assert.deepEqual(orders[at],expected.trace[first.offset][2])
    assert.ok(orders.length>at+1)
    return {layout,views,orders,at,kind:first.kind}
  }finally{replay.dispose()}
}
async function browserOrders({layout,views}){
  // A native browser has no Node FFA map registry. Restore the archived,
  // visible terrain only. The controller is the shipped HTML's own code.
  const scenario=MV.scenarioMap
  MV.scenarioMap=s=>s.ffaId?layout:scenario(s)
  const orders=[]
  let previous
  try{
    for(const v of views){
      if(previous)MV.v1313Carry(previous,v)
      previous=v
      const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
      orders.push(driver.next(v))
    }
    return JSON.parse(JSON.stringify(orders))
  }finally{
    if(previous)MV.v1313Carry(previous,null)
    MV.scenarioMap=scenario
  }
}
test('disconnected Chromium matches Node on actual 2, 3 and 4 player FFA decisions',
  {timeout:240000},async t=>{
    const page=await offline(t)
    if(!page)return
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    await page.goto(pathToFileURL(target).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-rendezvous-model"]').getAttribute('content'),modelHash)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),modelHash)
    const M=runtime(),env=setup('dev',10,true)
    t.after(installKnownForts(M))
    for(const [i,accept] of [[371,true],[391,true],[381,false],[395,true]]){
      const {layout,views,orders,at,kind}=fixture(M,env,i,accept,3)
      const actual=await page.evaluate(browserOrders,{layout,views})
      assert.deepEqual(actual[at],orders[at])
      assert.deepEqual(actual,orders)
      t.diagnostic(JSON.stringify({i,kind,accept,action:orders[at],matched:orders.length}))
    }
  })
