import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {gap} from '../scripts/mistvale-evolution-rendezvous-zones.mjs'
import {travel,marchDesign} from '../scripts/mistvale-evolution-march-field.mjs'
import {totals} from '../scripts/mistvale-evolution-march-alerts.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {adaptiveDriver} from '../scripts/mistvale-evolution-adaptive-driver.mjs'
import {home,setup,load} from '../scripts/mistvale-evolution-routing-games.mjs'
import {shared} from '../scripts/mistvale-evolution-reactive-format.mjs'
import {model} from '../scripts/mistvale-evolution-duty-first-export.mjs'
import {target,portable} from '../scripts/mistvale-evolution-march-export.mjs'
import {offline} from './mistvale-browser.mjs'

const terrain=rows=>({tiles:rows,w:rows[0].length,h:rows.length})
test('offset paths agree with engine hex distance in every column',()=>{
  const s=terrain(Array(7).fill('........'))
  for(const x of [0,3,4,7])for(const y of [0,3,6]){
    const a={x,y},map=travel(s,a)
    for(let i=0;i<s.w;i++)for(let j=0;j<s.h;j++){
      const b={x:i,y:j},p=map.path(b)
      assert.equal(map.at(b),gap(a,b))
      assert.equal(p.length,gap(a,b)+1)
      assert.ok(p.every((q,k)=>!k||gap(q,p[k-1])===1))
    }
  }
})
test('blocked, fogged and expensive terrain do not imply a legal order',()=>{
  const p={x:0,y:0},q={x:2,y:0}
  assert.deepEqual(travel(terrain(['.m.']),p).path(q),[])
  assert.equal(travel(terrain(['.?.']),p).at(q),2.5)
  for(const fly of [0,1]){
    const f=travel(terrain(['.w.','...']),{...p,fly})
    // The middle column is offset downwards. Avoiding the water at
    // (1,0) requires both steps along the edges of the lower row.
    assert.equal(f.at(q),fly?2:4)
    if(!fly)assert.deepEqual(f.path(q),[p,{x:0,y:1},{x:1,y:1},{x:2,y:1},q])
  }
})
test('only public geometry, mobility and history can influence route features',()=>{
  const s={...terrain(Array(7).fill('.............')),round:3,limited:0,city:0,leaders:1,fog:1,
    gold:20,wind:0,dew:0,players:2,homes:[{side:1,x:12,y:2},{side:0,x:0,y:3}],units:[
      {id:2,type:'archer',side:0,x:2,y:4,hp:20,mp:5,reach:3,fly:0},
      {id:3,type:'infantry',side:0,x:4,y:5,hp:24,mp:4,reach:1,fly:0}]}
  const first=marchDesign([s],1)
  assert.ok(first.fronts[0].plans.length>=8)
  for(const p of first.fronts[0].plans)assert.ok(p.x.every(Number.isFinite))
  Object.defineProperties(s,{seed:{get(){throw Error('seed')}},rng:{get(){throw Error('rng')}}})
  assert.deepEqual(marchDesign([s],1),first)
})
test('an early call with no encounter cannot be scored as a hit',()=>{
  const n=totals([{called:true,actual:null,base:0,march:0},{called:true,actual:{step:2},base:1,march:1},
    {called:true,actual:{step:3},base:3,march:1},{called:false}])
  assert.deepEqual([n.seats,n.called,n.withinFive,n.inWindow,n.gained,n.lost],[4,3,2,1,1,0])
})
test('offline browser matches the actual new route policy through a full turn',
  {timeout:300000,skip:!existsSync(target)||!existsSync(join(home,'search','batch-0','games','22-0.json.gz'))},async t=>{
    const page=await offline(t)
    if(!page)return
    page.setDefaultTimeout(90000)
    const {player}=await import('../scripts/mistvale-evolution-march-games.mjs')
    const M=runtime(),remove=installKnownForts(M),spec=model()
    const receipt=portable(true)
    const env=setup('search',0,true),task=env.input.tasks.find(t=>t.i===22&&!t.seat)
    const {row:{config},pool}=env.input.load(task)
    const {data:{shared:control}}=load(env,task)
    const g=open(config)
    try{
      const layout=M.mapOf(g.view()),views=[],orders=[],events=[]
      const choose=shared(spec.shared),state={weights:pool.champion,memory:{}}
      const fallback=v=>adaptiveDriver(M,M.v1313Turn,v,state,choose)
      const run=player(M,{fallback,notify:e=>events.push(e)},spec.front)
      let r,driver
      for(const [k,round,action] of control.trace){
        if(!k&&round===7)break
        assert.equal(g.side,k)
        if(!k){
          const v=g.view()
          v.config.seed=0
          views.push(structuredClone(v))
          if(r!==round){driver=run(v);r=round}
          const a=JSON.parse(JSON.stringify(driver.next(v)))
          assert.deepEqual(a,action)
          orders.push(a)
        }
        g.act(structuredClone(action))
      }
      assert.equal(g.s.round,7)
      const at=orders.length
      while(!g.side&&g.s.round===7){
        const v=g.view()
        v.config.seed=0
        views.push(structuredClone(v))
        if(r!==7){driver=run(v);r=7}
        const a=JSON.parse(JSON.stringify(driver.next(v)))
        orders.push(a)
        g.act(a)
        assert.ok(orders.length-at<100)
      }
      assert.ok(events.some(e=>e.stage==='guard'))
      assert.equal(orders.at(-1).kind,'end')
      await page.goto(pathToFileURL(target).href)
      const actual=await page.evaluate(async({layout,views})=>{
        const original=MV.scenarioMap
        MV.scenarioMap=s=>s.ffaId?layout:original(s)
        const out=[]
        let prev
        for(const v of views){
          if(prev)MV.v1313Carry(prev,v)
          prev=v
          const d=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
          out.push(d.next(v))
        }
        return JSON.parse(JSON.stringify(out))
      },{views,layout})
      assert.deepEqual(actual,orders)
      t.diagnostic(JSON.stringify({model:receipt.march,matched:orders.length,first:orders.slice(at,at+2)}))
    }finally{g.dispose();remove()}
})
