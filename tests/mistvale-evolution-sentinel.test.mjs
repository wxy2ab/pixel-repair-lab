import test from 'node:test'
import assert from 'node:assert/strict'
import {captain} from '../scripts/mistvale-evolution-sentinel-observe.mjs'
import {labels} from '../scripts/mistvale-evolution-sentinel-data.mjs'
import {proposal,sentinel} from '../scripts/mistvale-evolution-sentinel-policy.mjs'
import {first,threshold} from '../scripts/mistvale-evolution-sentinel-fit.mjs'
import {openingView,earlyPlan} from '../scripts/mistvale-evolution-sentinel-opening.mjs'
import {factors,chooseLive,chooseRetry} from '../scripts/mistvale-evolution-sentinel-rank.mjs'
import {learn,result,decide} from '../scripts/mistvale-evolution-sentinel-cycle.mjs'
import {jobsFor,sortResults} from '../scripts/mistvale-evolution-sentinel-recovery.mjs'
import {take} from '../scripts/mistvale-evolution-sentinel-ledger.mjs'
import {assess} from '../scripts/mistvale-evolution-sentinel-forward.mjs'
import {paired,bestFixed} from '../scripts/mistvale-evolution-sentinel-diagnose.mjs'
import {counts} from '../scripts/mistvale-evolution-sentinel-report.mjs'
function fixture(){
  const leader={id:13,x:2,y:2,z:0,side:0,type:'leader',hp:42,mp:5}
  const rival={...leader,id:15,x:9,side:1}
  const s={units:[leader,rival],side:0,phase:'playing',round:3,fog:true,config:{size:3,richness:2},
    gold:[80,0],eco:{stocks:[{metal:2}],sites:[{side:1,type:'sanctum',branch:1}]}}
  const landing={x:0,y:0,z:0,path:[{x:1,y:1},{x:0,y:0}],cost:3}
  const map={rules:{victory:'leaders'},tiles:Array(7).fill('.'.repeat(10)),economy:{plots:[{x:9,y:5}]}}
  const d=(p,q)=>Math.abs(p.x-q.x)+Math.abs(p.y-q.y)
  const M={mapOf:()=>map,v4Visible:v=>v,explored:(s,p)=>p.x<7,
    stats:()=>({hp:42,mp:5,reach:1,attacks:[{damage:4,strikes:3,reach:1}]}),
    moves:()=>[landing],distance:d,abilities:()=>[],skillPoints:()=>0,neighbors:()=>[],
    evasion:()=>20,groundPower:()=>0,formation:()=>'',canScreen:()=>false,canStand:()=>true,
    townLimits:()=>({trade:0,craft:0,actions:0}),ecoCount:()=>2,recruitCells:()=>[],
    economy:{siteLevel:()=>4}}
  const model={minimum:.26,danger:{cut:.49,base:0,trees:[],calibration:{a:1,b:0}}}
  return {M,s,leader,rival,model,landing}
}
test('unseen units, inventories, buildings and seed cannot change the public signal',()=>{
  const {M,s,rival}=fixture(),old=captain(M,s)
  const reject=()=>assert.fail('private state accessed')
  Object.defineProperty(s.config,'seed',{get:reject})
  Object.defineProperty(s,'rng',{get:reject})
  Object.defineProperty(s.gold,1,{get:reject})
  Object.defineProperty(s.eco.stocks,1,{get:reject})
  s.eco.sites[0].type='market'
  rival.x=8;rival.hp=2
  assert.deepEqual(captain(M,s),old)
  assert.equal(old.x.sanctum,0)
  assert.equal(old.x.foes,0)
  assert.equal(old.x.refills,8)
})
test('declines ordinary contact, spent actors, special and unexplored landings',()=>{
  const {M,s,rival,leader,model,landing}=fixture()
  assert.ok(proposal(M,s,model))
  rival.x=4
  assert.equal(proposal(M,s,model),null)
  rival.x=9;leader.acted=true
  assert.equal(proposal(M,s,model),null)
  leader.acted=false
  landing.path.push({x:9,y:5})
  assert.equal(proposal(M,s,model),null)
  landing.path.pop()
  M.mapOf().loot=[{x:0,y:0}]
  assert.equal(proposal(M,s,model),null)
})
test('only a genuine end is delayed, exactly once for the same unit',()=>{
  const {M,s,model}=fixture(),events=[],end={kind:'end'},prior={kind:'order',id:13,order:'ward'}
  let n=0
  const driver=sentinel(M,{fallback:()=>({next:()=>n++?end:prior}),notify:e=>events.push(e)},model)
  const d=driver(s)
  assert.equal(d.next(s),prior)
  assert.deepEqual(d.next(s),{kind:'move',id:13,x:0,y:0,z:0})
  assert.equal(d.next(s),end)
  assert.equal(n,2)
  assert.equal(driver({...s,round:4}).next(),end)
  assert.equal(events.length,1)
  assert.equal(events[0].original,end)
  assert.ok(events[0].x.every(Number.isFinite))
})
test('refill labels need a hit command, not merely a purchase or an unrelated ability',()=>{
  const row={hits:1,y:{target:1,lost:0,focus:0}}
  assert.equal(labels(row,[{items:['potion']}]).danger,0)
  assert.equal(labels(row,[{items:['elixir']}]).danger,1)
  assert.equal(labels(row,[{items:['skyhorn']}]).refill,1)
  assert.equal(labels({...row,hits:0,y:{target:0,lost:1}},[]).danger,0)
  assert.throws(()=>labels(row,[]))
})
test('early false alarms cannot earn late credit',()=>{
  const seq=[[{y:0,p:.6,soon:1},{y:1,p:.9,soon:1}],[{y:1,p:.8,soon:1}],[]]
  assert.equal(first(seq,.5).fp,1)
  assert.equal(first(seq,.5).tp,1)
  assert.equal(threshold(seq),.8)
  assert.equal(first(seq,.8).f1,1)
})
test('opening is rule-gated, plans cover four full turns and use no ids',()=>{
  const {M,s}=fixture(),x=openingView(M,s)
  assert.ok(factors(x).every(Number.isFinite))
  for(const k of ['id','seat','terrain','seed'])assert.ok(!(k in x))
  M.townLimits=()=>({actions:1})
  assert.equal(openingView(M,s),null)
  assert.deepEqual(['early','hold','late'].map(k=>[earlyPlan(k).start,earlyPlan(k).stop]),[[3,6],[4,7],[5,8]])
})
test('retry ranking omits the failed action, pays only for actual attempts',()=>{
  const {M,s}=fixture(),x=openingView(M,s)
  const y={keep:0,early:1,late:1,advance:0,hold:0}
  const games=Array.from({length:20},(_,j)=>({id:j,x,y:{...y,early:+(j<11),late:+(j>=11)}}))
  const model=learn(games)
  assert.equal(chooseLive(model,x),'early')
  assert.equal(chooseRetry(model,x,'early'),'late')
  const r=result([...games,{id:20,x,y:{...y,keep:1}}],v=>decide(model,v))
  assert.deepEqual([r.one,r.two,r.rollouts,r.possible],[11,20,29,20])
  assert.equal(r.scores.at(-1).tries.length,0)
})
test('new child is a continuation of the prior trajectory and does not require a win',()=>{
  const db={dir:'test',key:'t',records:[{}],plan:{targets:[{id:'r',round:16}]}}
  const arms=jobsFor(db,1,[])
  assert.deepEqual(arms.map(t=>t.task.policy.start),[13,5])
  const prior=arms.map((t,i)=>({...t.task,completed:true,link:'p'+i,
    actual:{survived:20+i,rank:2,result:{win:false,losses:4}}}))
  assert.equal(prior.toSorted(sortResults)[0].arm,'early')
  const [job]=jobsFor(db,2,prior)
  assert.equal(job.task.parent,'p1')
  assert.deepEqual(job.task.extra,['plain'])
})
test('archive keeps earlier wins and admits a strictly better win',()=>{
  const best={result:{win:true,rounds:12,losses:4}},record={id:'r',best}
  assert.equal(take(record,{result:{win:false}}),null)
  assert.equal(take(record,{result:{win:true,rounds:12,losses:5}}),null)
  assert.equal(take(record,{result:{win:true,rounds:12,losses:3}}).previous,best)
  assert.equal(record.best.result.losses,3)
})
test('joint outcomes on one map are resampled together',()=>{
  const rows=[{terrain:'a',d:-1},{terrain:'a',d:1},{terrain:'b',d:0}]
  const r=paired(rows,t=>t.d)
  assert.deepEqual([r.maps,r.n,r.lo,r.hi],[2,3,0,0])
})
test('a weak update cannot displace the incumbent, even with more retries',()=>{
  const games=Array.from({length:15},(_,id)=>({id,terrain:'t'+id,x:{},y:{
    keep:0,early:1,late:0,advance:+(id===0),hold:0
  }}))
  const previous=result(games,()=>({live:'keep',first:'early',second:'advance'}))
  const candidate=result(games,()=>({live:'advance',first:'late',second:'early'}))
  const change=assess(games,previous,candidate)
  assert.equal(change.changeLive,false)
  assert.equal(change.changeRetry,false)
  assert.equal(assess(games,candidate,previous).changeRetry,true)
  assert.equal(bestFixed(games).first,'early')
})
test('per-seat activity counts exclude rival moves and end markers',()=>{
  const trace=[[0,3,{kind:'move'}],[1,3,{kind:'move'}],[0,3,{kind:'end'}],
    [0,4,{kind:'recruit',type:'archer'}],[0,4,{kind:'recruit',type:'archer'}]]
  assert.deepEqual(counts({trace},0),{3:{'移动':1},4:{'招募 archer':2}})
})
