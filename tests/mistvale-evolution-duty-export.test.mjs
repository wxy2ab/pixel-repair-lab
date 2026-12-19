import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {pathToFileURL} from 'node:url'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {setup,load,home} from '../scripts/mistvale-evolution-routing-games.mjs'
import {adaptiveDriver} from '../scripts/mistvale-evolution-adaptive-driver.mjs'
import {shared} from '../scripts/mistvale-evolution-reactive-format.mjs'
import {duty} from '../scripts/mistvale-evolution-duty-policy.mjs'
import {model,render,portable,dir,target} from '../scripts/mistvale-evolution-duty-export.mjs'
import {offline} from './mistvale-browser.mjs'

test('the portable duties player keeps the frozen shared and team policies without a gate',()=>{
  const receipt=portable({verify:true}),spec=model()
  assert.deepEqual(receipt,JSON.parse(readFileSync(join(dir,'portable.json'),'utf8')))
  assert.equal(receipt.accept,'all')
  assert.equal(receipt.model,digest(spec))
  assert.equal(receipt.front,digest(spec.front))
  assert.equal(receipt.shared,digest(spec.shared))
  assert.throws(()=>render({...spec,shared:{}}),/Changed shared/)
  assert.throws(()=>render({...spec,front:{}}),/Changed team/)
  assert.throws(()=>render({...spec,gate:true}))
})

function fixture(M,spec){
  const env=setup('search',0,true),task=env.input.tasks.find(t=>t.i===1&&t.seat===0)
  const {row:{config,terrain},pool}=env.input.load(task)
  const {data}=load(env,task),control=data.shared??data.base
  assert.equal(config.fog,'off')
  assert.equal(task.players,3)
  assert.deepEqual(control.trace[146],[0,11,{kind:'end'}])
  const g=open(config)
  try{
    const layout=M.mapOf(g.view()),events=[],views=[],orders=[]
    assert.equal(digest(layout.tiles),terrain)
    assert.equal(g.s.rng>>>0,control.combat)
    const choose=shared(spec.shared),player={memory:{},weights:pool.champion}
    const start=duty(M,{fallback:v=>adaptiveDriver(M,M.v1313Turn,v,player,choose),
      notify:t=>events.push(t)},spec.front,()=>true)
    let seen,driver
    function step(){
      const v=g.view()
      v.config.seed=0
      views.push(structuredClone(v))
      if(v.round!==seen){
        driver=start(v)
        seen=v.round
      }
      const a=JSON.parse(JSON.stringify(driver.next(v)))
      orders.push(a)
      return a
    }
    // Replay exactly the shared control up to its first replaced end.
    for(const [k,round,a] of control.trace.slice(0,146)){
      assert.equal(g.side,k)
      assert.equal(g.s.round,round)
      if(!k)assert.deepEqual(step(),a)
      g.act(structuredClone(a))
    }
    assert.equal(events.length,0)
    // Every later position must include the effect of the previous move.
    for(const [id,x,y] of [[20,33,13],[32,32,13],[4,32,14]]){
      assert.equal(g.side,0)
      assert.equal(g.s.round,11)
      const a=step()
      assert.deepEqual(a,{kind:'move',id,x,y,z:0})
      g.act(a)
    }
    assert.deepEqual(step(),{kind:'end'})
    assert.deepEqual(events.map(e=>e.stage),['rear','guard','medic'])
    const {opening,roles,plan}=events[0]
    assert.ok(opening)
    assert.equal(plan.gun,20)
    assert.equal(plan.guard,32)
    assert.equal(roles.find(r=>r.id===20).role,'ranged')
    assert.ok(roles.find(r=>r.id===32).screen)
    assert.equal(roles.find(r=>r.id===4).role,'medic')
    const unit=id=>g.s.units.find(t=>t.id===id&&!t.side)
    assert.equal(M.distance(unit(20),unit(32)),1)
    assert.equal(M.distance(unit(4),unit(32)),1)
    // Screen geometry from the predicted direction, before actual contact.
    assert.ok(M.canScreen(plan.goals[0].foe,unit(20),unit(32)))
    return {layout,views,orders}
  }finally{g.dispose()}
}

async function browserOrders({views,layout}){
  // Only supply public snapshots and the map normally in Node's FFA
  // registry. Each browser turn and every order come from the HTML.
  const original=MV.scenarioMap
  MV.scenarioMap=s=>s.ffaId?layout:original(s)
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
    MV.scenarioMap=original
  }
}

test('offline Chromium executes the ranged move, shield and medic in order after eleven shared turns',
  {timeout:300000},async t=>{
    if(!existsSync(join(home,'search','batch-0','games','1-0.json.gz')))return t.skip('Missing training replay')
    const page=await offline(t)
    if(!page)return
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    await page.goto(pathToFileURL(target).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    const spec=model(),M=runtime()
    t.after(installKnownForts(M))
    assert.equal(await page.locator('meta[name="mistvale-duty-model"]').getAttribute('content'),digest(spec))
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),digest(spec))
    const {views,orders,layout}=fixture(M,spec)
    const actual=await page.evaluate(browserOrders,{views,layout})
    assert.deepEqual(actual,orders)
    t.diagnostic(JSON.stringify({map:'search-0-1',matched:orders.length,extra:actual.slice(-4,-1)}))
  })
