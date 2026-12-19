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
import {reserve} from '../scripts/mistvale-evolution-reserve-policy.mjs'
import {model,render,portable,dir,target} from '../scripts/mistvale-evolution-reserve-export.mjs'
import {offline} from './mistvale-browser.mjs'

test('the frozen reserve page contains the exact shared fallback and team forecast',()=>{
  const receipt=portable({verify:true}),spec=model()
  assert.deepEqual(receipt,JSON.parse(readFileSync(join(dir,'portable.json'),'utf8')))
  assert.equal(receipt.accept,'all')
  assert.equal(receipt.model,digest(spec))
  assert.equal(receipt.front,digest(spec.front))
  assert.equal(receipt.shared,digest(spec.shared))
  assert.throws(()=>render({...spec,shared:{}}),/Changed shared/)
  assert.throws(()=>render({...spec,front:{}}),/Changed team/)
  assert.throws(()=>render({...spec,decision:true}),/Expected all eligible/)
})

// The archived training prefix includes a genuine shared-only choice at
// the market. At the first reserve edit execute both new orders in the
// engine, rather than pairing new commands with stale archived positions.
function fixture(M,spec){
  const env=setup('search',0,true),task=env.input.tasks.find(t=>t.i===22&&t.seat===0)
  const {row:{config,terrain},pool}=env.input.load(task)
  const {data:{base,shared:other}}=load(env,task)
  assert.equal(config.fog,'off')
  assert.equal(base.trace[34][2].branch,1)
  assert.equal(other.trace[34][2].branch,2)
  assert.deepEqual(other.trace[131],[0,7,{kind:'end'}])
  const g=open(config)
  try{
    const layout=M.mapOf(g.view()),notes=[],views=[],orders=[]
    assert.equal(digest(layout.tiles),terrain)
    assert.equal(g.s.rng>>>0,other.combat)
    const choose=shared(spec.shared),player={memory:{},weights:pool.champion}
    const start=reserve(M,{fallback:v=>adaptiveDriver(M,M.v1313Turn,v,player,choose),
      notify:t=>notes.push(t)},spec.front,()=>true)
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
    for(const [k,round,a] of other.trace.slice(0,131)){
      assert.equal(g.side,k)
      assert.equal(g.s.round,round)
      if(!k)assert.deepEqual(step(),a)
      g.act(structuredClone(a))
    }
    assert.equal(notes.length,0)
    assert.equal(g.side,0)
    assert.equal(g.s.round,7)
    for(const a of [{kind:'move',id:19,x:8,y:18,z:0},{kind:'move',id:3,x:7,y:15,z:0},{kind:'end'}]){
      assert.deepEqual(step(),a)
      g.act(a)
    }
    assert.equal(notes.length,2)
    assert.ok(notes[0].opening&&notes[1].partner)
    return {layout,views,orders}
  }finally{g.dispose()}
}

async function browserOrders({views,layout}){
  // The test supplies only the missing FFA map registry and the public
  // boards. The classifier, predictor and planner all come from the HTML.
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

test('disconnected Chromium follows the shared prefix and executes the reserve pair before ending',
  {timeout:240000},async t=>{
    if(!existsSync(join(home,'search','batch-0','games','22-0.json.gz')))return t.skip('Missing training replay')
    const page=await offline(t)
    if(!page)return
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    await page.goto(pathToFileURL(target).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    const spec=model(),M=runtime()
    t.after(installKnownForts(M))
    assert.equal(await page.locator('meta[name="mistvale-reserve-model"]').getAttribute('content'),digest(spec))
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),digest(spec))
    const {views,orders,layout}=fixture(M,spec)
    const actual=await page.evaluate(browserOrders,{views,layout})
    assert.deepEqual(actual,orders)
    t.diagnostic(JSON.stringify({map:'search-0-22',matched:orders.length,extra:actual.slice(-3,-1)}))
  })
