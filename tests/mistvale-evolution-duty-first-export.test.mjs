import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {pathToFileURL} from 'node:url'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {home,setup,load} from '../scripts/mistvale-evolution-routing-games.mjs'
import {adaptiveDriver} from '../scripts/mistvale-evolution-adaptive-driver.mjs'
import {shared} from '../scripts/mistvale-evolution-reactive-format.mjs'
import {firstDuty} from '../scripts/mistvale-evolution-duty-first.mjs'
import {dir,model,portable,target} from '../scripts/mistvale-evolution-duty-first-export.mjs'
import {offline} from './mistvale-browser.mjs'

test('duties first changes the controller and preserves both frozen models',()=>{
  const receipt=portable({verify:true})
  const read=name=>JSON.parse(readFileSync(join(dir,name),'utf8'))
  assert.deepEqual(receipt,read('first-portable.json'))
  const previous=read('portable.json')
  for(const name of ['model','shared','front','accept'])assert.equal(receipt[name],previous[name])
  assert.notEqual(receipt.html,previous.html)
  assert.equal(receipt.mode,'first')
  assert.equal(receipt.controller,digest(firstDuty.toString().replaceAll('\r\n','\n')))
})

// The control already disagrees with the base market upgrade in turn 2.
// Follow the real shared line up to the opening of turn 7 and execute the
// rest of that turn on the changed board, without forcing another command.
function fixture(M,spec){
  const env=setup('search',0,true),task=env.input.tasks.find(t=>t.i===22&&t.seat===0)
  const {row:{config,terrain},pool}=env.input.load(task)
  const {data:{base,shared:control}}=load(env,task)
  assert.equal(config.fog,'off')
  assert.equal(base.trace[34][2].branch,1)
  assert.equal(control.trace[34][2].branch,2)
  const startAt=control.trace.findIndex(([k,r])=>!k&&r===7)
  assert.equal(startAt,122)
  const g=open(config)
  try{
    const views=[],orders=[],events=[],layout=M.mapOf(g.view())
    assert.equal(digest(layout.tiles),terrain)
    assert.equal(g.s.rng>>>0,control.combat)
    const choose=shared(spec.shared),player={memory:{},weights:pool.champion}
    const handoffs=[]
    function fallback(v){
      if(v.round===7)handoffs.push({at:orders.length,units:v.units.filter(u=>!u.side&&[2,21].includes(u.id))
        .map(u=>[u.id,u.x,u.y,u.mp])})
      return adaptiveDriver(M,M.v1313Turn,v,player,choose)
    }
    const start=firstDuty(M,{fallback,notify:e=>events.push(e)},spec.front,'first')
    let driver,round
    function step(){
      const v=g.view()
      v.config.seed=0
      views.push(structuredClone(v))
      if(round!==v.round){round=v.round;driver=start(v)}
      const a=JSON.parse(JSON.stringify(driver.next(v)))
      orders.push(a)
      return a
    }
    for(const [k,r,a] of control.trace.slice(0,startAt)){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!k)assert.deepEqual(step(),a)
      g.act(structuredClone(a))
    }
    assert.equal(events.length,0)
    const at=orders.length
    while(g.side===0&&g.s.round===7){
      assert.ok(orders.length-at<100)
      g.act(step())
    }
    assert.deepEqual(events.map(t=>t.stage),['rear','guard'])
    assert.deepEqual(orders.slice(at,at+2),[
      {kind:'move',id:21,x:5,y:13,z:0},{kind:'move',id:2,x:6,y:14,z:0}
    ])
    assert.deepEqual(handoffs,[{at:at+2,units:[[2,6,14,1],[21,5,13,0]]}])
    assert.deepEqual(orders[at+2],control.trace[startAt][2])
    assert.equal(orders[at+2].kind,'bond')
    assert.equal(orders.at(-1).kind,'end')
    return {layout,views,orders,handoff:handoffs[0]}
  }finally{g.dispose()}
}

async function browserOrders({layout,views}){
  const scenario=MV.scenarioMap,proposals=MV.v1310Proposals
  const orders=[]
  let previous,handoff
  MV.scenarioMap=v=>v.ffaId?layout:scenario(v)
  // Observe the first call to the normal opening evaluator. Do not
  // supply a move, alter its board, or replace its returned candidates.
  MV.v1310Proposals=function(v,...rest){
    if(v.round===7&&!handoff)handoff={at:orders.length,units:v.units.filter(u=>!u.side&&[2,21].includes(u.id))
      .map(u=>[u.id,u.x,u.y,u.mp])}
    return proposals.call(this,v,...rest)
  }
  try{
    for(const v of views){
      if(previous)MV.v1313Carry(previous,v)
      previous=v
      const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
      orders.push(driver.next(v))
    }
    return JSON.parse(JSON.stringify({orders,handoff}))
  }finally{
    if(previous)MV.v1313Carry(previous,null)
    MV.v1310Proposals=proposals
    MV.scenarioMap=scenario
  }
}

test('offline Chromium forms the pair first and starts shared play with updated positions and MP',
  {timeout:300000},async t=>{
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
    assert.equal(await page.locator('meta[name="mistvale-duty-first-model"]').getAttribute('content'),digest(spec))
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),digest(spec))
    const {layout,views,orders,handoff}=fixture(M,spec)
    const actual=await page.evaluate(browserOrders,{layout,views})
    assert.deepEqual(actual.handoff,handoff)
    assert.deepEqual(actual.orders,orders)
    t.diagnostic(JSON.stringify({map:'search-0-22',matched:orders.length,handoff}))
  })
