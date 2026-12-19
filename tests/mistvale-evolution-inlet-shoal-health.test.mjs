import test from 'node:test'
import assert from 'node:assert/strict'
import {advise,diagnose,prefix,requires,windowDelta} from '../scripts/mistvale-evolution-inlet-shoal-health.mjs'
import {identity} from '../scripts/mistvale-evolution-inlet-shoal-health-handles.mjs'
import {roles,image} from '../scripts/mistvale-evolution-inlet-shoal-health-pins.mjs'
import {audit,charge,classify,digest,recount,witnessed} from '../scripts/mistvale-evolution-inlet-shoal-health-score.mjs'

test('require exact native identity, lock, unique command and complete enumeration',()=>{
  const role=roles[0]
  const row={pid:role.pid,born:role.born,exe:image,cmd:role.command,cpuMs:0,exited:false}
  const state=(nodes,lock=role.pid,trusted=true)=>identity(role,{nodes,trusted},lock).state
  assert.equal(state([row]),'live')
  assert.equal(state([]),'orphan-unproven')
  assert.equal(state([],null),'missing-unproven')
  assert.equal(state([row],null),'lock-conflict')
  assert.equal(state([row],role.pid,false),'untrusted')
  assert.equal(state([{...row,exited:true,code:1}]),'exit-observed')
  for(const delta of [{pid:71},{born:String(BigInt(role.born)+1n)},{cmd:role.command+' --run'},{exe:'node.exe'}])
    assert.equal(state([{...row,...delta}]),'conflict')
  assert.equal(state([row,{...row,pid:71}]),'conflict')
})
test('manual stop, normal completion, idle and missing dependencies never authorize restart',()=>{
  const j={process:{state:'live',cpuMs:0},progress:{count:0,goal:60}}
  assert.equal(diagnose(j),'ready-no-cpu-sample')
  assert.equal(diagnose(j,[{}]),'waiting')
  assert.equal(diagnose(j,[{unavailable:true}]),'dependency-review')
  assert.equal(diagnose({...j,stopped:true}),'stop-marked')
  assert.equal(diagnose({...j,progress:{gap:true}}),'seal-gap')
  assert.equal(diagnose({process:{state:'missing-unproven'},progress:{done:true}}),'complete')
  assert.match(advise('variety',{status:'missing-unproven'}),/守护/)
})
test('sparse and offset seals and dependencies',()=>{
  assert.equal(prefix([3,1,5],[1,3,5,9]).next,9)
  assert.equal(prefix([3,1,5]).gap,true)
  assert.equal(prefix([10,11],null,10).count,2)
  const schedule=Array.from({length:720},(_,i)=>Math.floor(1.5*(i+1)))
  const p={count:9,next:10,goal:60}
  assert.deepEqual(requires('pivot-stream',p,schedule),[['variety',180]])
  assert.deepEqual(requires('tide-lead',{...p,count:0},schedule),[['tide-feed',10],['tide-flow',9]])
  assert.deepEqual(requires('tide-witness',p,schedule),[['tide-guard',10,'plan']])
})
test('sealed consecutive evidence separates plateau from no attempts',()=>{
  const a={totals:{tries:2,accepted:1,changed:1}}
  const b={chain:digest(a),totals:{...a.totals}}
  assert.equal(windowDelta('polish',[a,b]).plateau,false)
  b.totals.tries++
  assert.equal(windowDelta('polish',[a,b]).plateau,true)
  b.chain='wrong'
  assert.throws(()=>windowDelta('polish',[a,b]))
})
const branch=(actions,win=false)=>({win,timeout:false,rounds:2,losses:1,actions,hash:String(actions)})
function row(){
  const results={base:branch(10),guild:branch(12),line:branch(9,true),foundry:branch(8),caravan:branch(21)}
  const c={first:'guild',backup:'line',second:'line',tries:2,hit:0,spent:20,switched:0}
  return {n:2,routes:{base:'base',cycle:'base'},results,calls:{cycle:c}}
}
test('original budget admits ties, detects overcharge and distinguishes missed wins',()=>{
  const r=row()
  assert.equal(classify(r).kind,'orderMiss')
  assert.equal(recount([r]).search.cycle.hit,0)
  r.results.line.actions=21
  assert.equal(classify(r).kind,'budgetMiss')
  r.results.line.win=false
  assert.equal(classify(r).kind,'poolLoss')
  r.results.line=branch(8,true)
  assert.equal(charge(r.results,r.calls.cycle).hit,1)
  assert.throws(()=>recount([r]))
  r.calls.cycle.hit=1
  assert.equal(recount([r]).search.cycle.rescue,1)
  r.results.guild.actions=20
  assert.throws(()=>charge(r.results,r.calls.cycle))
})
test('no score reads beyond feed receipt or without a complete witness',()=>{
  const feed={},flow={source:digest(feed)},lead={flow:digest(flow)},guard={lead:digest(lead)}
  const plans={'tide-feed':feed,'tide-flow':flow,'tide-lead':lead,'tide-guard':guard,'tide-witness':{source:digest(guard)}}
  let reads=0
  assert.throws(()=>audit(()=>reads++,{'tide-flow':1,'tide-feed':0,'tide-lead':9},plans))
  assert.equal(reads,0)
  const v={b:10,trained:8,tag:'forward'},g={b:10,through:8,ticket:digest(v),tag:'forward'}
  const w={b:10,tag:'forward',vote:digest(v),guard:digest(g),started:Array(12).fill(false)}
  assert.ok(witnessed(10,v,g,w))
  w.started[11]=true
  assert.ok(!witnessed(10,v,g,w))
  assert.ok(!witnessed(10,v,g,null))
})
test('first guard settlement starts at the lead plan and next tickets keep a two-block lag',()=>{
  const feed={jobs:Array.from({length:12},(_,j)=>[j])},flow={source:digest(feed)}
  const lead={flow:digest(flow)},guard={lead:digest(lead)},witness={source:digest(guard)}
  const plans={'tide-feed':feed,'tide-flow':flow,'tide-lead':lead,'tide-guard':guard,'tide-witness':witness}
  const store=new Map(),read=(name,k)=>store.get(name+'/'+k)
  const save=(name,k,item)=>{store.set('tide-'+name+'/'+k,item);return digest(item)}
  const a={n:0,live:{},search:{}},b={n:0,live:{},search:{}},c={n:0,live:{},search:{}}
  let up=digest(feed),chain=digest(flow),vote=digest(lead),gate=digest(guard),seal=digest(witness)
  const pages=[vote,vote]
  for(let j=1;j<=12;j++){
    const k='closed-'+j,d='block-'+j+'/',tag='forward',indices=feed.jobs[j-1]
    const t={b:j,chain,up,indices,tag}
    const r={...row(),terrain:'map'+j,seat:0}
    const u={rows:[r],feedback:[classify(r).feedback]}
    up=save('feed',k,{b:j,chain:up,n:1})
    const stats=recount([r],a)
    chain=save('flow',k,{key:save('flow',d+'plan',t),up,tag,result:save('flow',d+'result',u),
      stats,totals:structuredClone(a)})
    if(j<10)continue
    const m={...r,routes:{...r.routes,vote:'base'}}
    vote=save('lead',d+'plan',{tag,b:j,chain:vote,trained:j-2,indices})
    const source=save('lead',k,{b:j,ticket:vote,tag,source:up,rows:save('lead',d+'rows',[m]),
      stats:recount([m],b),totals:structuredClone(b)})
    gate=save('guard',d+'plan',{tag,b:j,chain:gate,through:j-2,ticket:vote,prior:pages.at(-2),decision:'vote'})
    const h={...m,routes:{...m.routes,guard:'base'}}
    pages.push(save('guard',k,{b:j,tag,ticket:gate,source,prior:pages.at(-1),rows:digest([h]),
      stats:recount([h],c),totals:structuredClone(c)}))
    seal=save('witness','witness-'+j,{b:j,tag,chain:seal,vote,guard:gate,started:Array(12).fill(false)})
  }
  const through=Object.fromEntries(Object.keys(plans).map(k=>[k,12]))
  const result=audit((name,k)=>structuredClone(read(name,k)),through,plans)
  assert.deepEqual(result.certified.panels,[10,11,12])
  assert.equal(result.certified.n,3)
})
