import test from 'node:test'
import assert from 'node:assert/strict'
import {start,update,empty,search} from '../scripts/mistvale-evolution-tempo-search.mjs'
import {signals,decide} from '../scripts/mistvale-evolution-tempo-signals.mjs'
import {allocation,balance} from '../scripts/mistvale-evolution-tempo-balance.mjs'
import {audit,reach} from '../scripts/mistvale-evolution-tempo-audit.mjs'
import {posture,pivot} from '../scripts/mistvale-evolution-tempo-levy.mjs'
import {extend} from '../scripts/mistvale-evolution-tempo-delay.mjs'
import {atFive,compare,tally} from '../scripts/mistvale-evolution-tempo-economy.mjs'

const score=(win,actions=6,rounds=20,losses=3)=>({win,actions,rounds,losses,timeout:false,hash:'a'.repeat(64)})
function make(id,win,options=['joint','solo']){
  const x={changed:1,players:2,reach:3,shift:0,attack:0,pressure:15}
  const request={id,options,base:score(win),x,players:2,eliminate:1,turns:{joint:4,solo:4}}
  return {terrain:id.split('/')[0],request,results:{joint:score(!win),solo:score(false)}}
}
const example=()=>[make('a/0',false),make('a/1',false),make('b/0',true),make('b/1',false)]
const replay=rows=>(id,k,left)=>{
  const result=rows.find(t=>t.request.id===id).results[k]
  return result.actions<=left?{actions:result.actions,result}:{actions:left,result:null}
}

test('coverage counts distinct maps, not each seat on the same map',async()=>{
  const rows=example(),starts=start(rows)
  assert.deepEqual(reach(rows,starts),{base:1,empty:1,possible:1,rescue:3,refine:0})
  assert.throws(()=>start(rows.slice(1)))
  assert.throws(()=>start([rows[0],rows[0]]))
  const r=await search(starts,empty(),'tempo',25,false,replay(rows))
  assert.equal(audit(rows,starts,r).maps,1)
  assert.equal(r.winners.length,3)
  assert.equal(r.spent,18)
})
test('purchased data include only complete attempts, no unpaid sibling reads',async()=>{
  const rows=example(),starts=start(rows),m=empty()
  const r=await search(starts,m,'tempo',9,false,replay(rows))
  assert.equal(r.log.length,2)
  assert.equal(r.log[1].actions,3)
  assert.ok(!r.log[1].result)
  const guarded=rows.map(t=>({...t,results:new Proxy({},{get(){throw Error('unpaid')}})}))
  update(m,guarded,[r])
  assert.equal(m.trials,1)
  assert.equal(m.policy.joint.offers.all.n,4)
  assert.ok(!m.policy.solo.loss.all)
  assert.equal(audit(rows,starts,r).completed,1)
  r.log[1].actions=4
  assert.throws(()=>audit(rows,starts,r))
})
test('never downgrade a win. Faster wins take priority over losses, then reduce losses',async()=>{
  const rows=example(),s=start(rows)
  rows[2].results={joint:score(true,5,17,5),solo:score(true,5,17,2)}
  const r=await balance(s,empty(),25,true,replay(rows))
  assert.equal(r.winners.length,1)
  assert.equal(r.winners[0].arm,'solo')
  assert.equal(audit(rows,s,r).saved,3)
  rows[2].results.solo=score(true,4,18,0)
  assert.equal((await search(s,empty(),'tempo',25,true,replay(rows))).winners[0].arm,'joint')
})
test('switching queues preserves paid costs, removes duplicates and never exceeds the full budget',async()=>{
  const rows=example(),s=start(rows)
  assert.equal(allocation(s,17),9)
  rows[0].results.joint=score(false,10)
  for(const b of [1,5,6,9,13,17,22,30,99]){
    const seen=new Set()
    const r=await balance(s,empty(),b,false,(id,k,left)=>{
      assert.ok(!seen.has(id+k));seen.add(id+k)
      return replay(rows)(id,k,left)
    })
    assert.ok(r.spent<=b)
    assert.equal(audit(rows,s,r).completed,r.log.filter(e=>e.result).length)
    if(b===17)assert.equal(r.first,10)
  }
})
test('unavailable applications do not enter the public decision',()=>{
  const rows=example()
  for(const t of rows){t.results.joint=score(false);t.results.solo=score(true)}
  const m=update(empty(),rows),x=rows[0].request.x
  assert.equal(decide(m.policy,'guard',x),'solo')
  assert.equal(decide(m.policy,'guard',{...x,changed:0}),false)
  assert.equal(decide(m.policy,'guard',{...x,win:false,result:1,id:'foo'}),'solo')
  assert.equal(decide({},'guard',x),false)
})
test('public pressure uses a direction without predicting an order',()=>{
  assert.equal(posture([]),'unknown')
  assert.equal(posture([{press:.36},{press:.30}]),'pressure')
  assert.equal(posture([{press:.08,elsewhere:.6}]),'diversion')
  const x={players:3,press:.65,pair:true,ahead:2,screen:true,advance:2,cover:1,deltaFront:1}
  assert.ok(signals('muster',x).includes('formation/press/ready'))
  assert.deepEqual(signals('muster',x),signals('muster',{...x,expectedTarget:24,route:[1,2]}))
})
test('no invented trial cost or empty return before exhausting the budget',async()=>{
  const s=start(example())
  for(const bad of [{actions:0},{actions:1,result:score(false)},{actions:2},{actions:21}]){
    await assert.rejects(search(s,empty(),'tempo',20,false,()=>bad))
  }
})
test('one R5 substitution, identical prefix and ordinary timing of next strategy selection',()=>{
  const original={kind:'economy',op:'build',type:'hall'},action={kind:'recruit',type:'archer'}
  assert.ok(pivot(5,original));assert.ok(!pivot(6,original));assert.ok(!pivot(5,{...original,op:'upgrade'}))
  const prefix=[[0,5,original],[1,5,{kind:'move'}]]
  const base={combat:9,terrain:'test',trace:[...prefix,[1,5,original]]}
  const offset=atFive(base.trace,1)
  assert.equal(offset,2)
  const data={...base,trace:[...prefix,[1,5,action]]}
  compare(base,{data,decision:{original,action}},1,2)
  assert.throws(()=>compare(base,{data:{...data,trace:[...prefix.reverse(),[1,5,action]]},decision:{original,action}},1,2))
  const m={round:5,name:'levy',until:10}
  assert.deepEqual(extend(m,5),{prior:'levy',until:10})
  assert.deepEqual(m,{round:5,name:'battery',until:10})
  assert.equal(tally([{decision:true,offset:5,base:score(false),result:score(true),nextHall:5}]).builtSameRound,1)
})
