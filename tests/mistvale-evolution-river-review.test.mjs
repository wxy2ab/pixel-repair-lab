import test from 'node:test'
import assert from 'node:assert/strict'
import {route,pooled,auditSearch,trend,costs,advise} from '../scripts/mistvale-evolution-river-review.mjs'
import {plannerGate} from '../scripts/mistvale-evolution-strategy.mjs'

const winner=win=>({win,hash:String(win),timeout:false,score:Number(win),attacks:5,turns:2})
const pair=(seed,rival,win)=>({seed,seat:0,rival,sides:3,base:winner(!win),candidate:winner(win)})
const gate=(net,promote=false)=>({maps:64,base:{wins:14,timeouts:3,attacksPerTurn:2},
  candidate:{wins:14+net,timeouts:3,attacksPerTurn:2},gained:5+net,lost:5,reason:'uncertain',promote})
const sequence=(net=[1,1,1,-1,-1,-1])=>net.map((n,i)=>({stage:i+1,base:'player',active:2,incumbent:'player',
  route:{name:'fit',base:'player',submitted:String(i)},source:'V3',arena:gate(n),planner:gate(n)}))

test('distinguish fitted, patched and hybrid entries from the candidate actually submitted',()=>{
  const champion={stage:0,schema:1,heads:{}},model={...champion,stage:2,scout:{radius:10}}
  const experiment={selected:true,family:'scout',patch:{scout:model.scout}}
  const fit={model:{...champion,stage:2},program:null}
  const applied=route({stage:2,experiment,programAccepted:false},champion,model,fit)
  assert.equal(applied.name,'patch')
  assert.notEqual(applied.submitted,applied.fitted)
  assert.equal(route({stage:2},champion,fit.model,fit).name,'fit')
  const program={wind:2,horn:1,armor:1,force:6,commit:85}
  assert.equal(route({stage:2,programAccepted:true},champion,{...fit.model,program},{...fit,program}).name,'program')
  assert.throws(()=>route({stage:2,experiment,programAccepted:true},champion,model,fit))
  assert.throws(()=>route({stage:2,experiment,programAccepted:false},champion,fit.model,fit))
})
test('pool only identical submitted policies with identical incumbents and engine versions',()=>{
  const fixed=(stage,key='x',base='a',source='s')=>({stage,route:{base,submitted:key},source,
    pairs:[pair(stage*2,'v1312',true),pair(stage*2+1,'champion',false)]})
  const [group,...rest]=pooled([fixed(1),fixed(2,'y'),fixed(3),fixed(4,'x','b'),fixed(5,'x','a','old')])
  assert.equal(rest.length,0)
  assert.deepEqual(group.stages,[1,3])
  assert.equal(group.rivals.v1312.gained,2)
  assert.equal(group.rivals.champion.lost,2)
  assert.equal(group.all.maps,4)
  assert.throws(()=>pooled([fixed(1),fixed(1)]))
})
test('reference changes, source changes and promotions reset the comparison period',()=>{
  assert.ok(trend(sequence(),'arena',3).adverse)
  for(const edit of [r=>r[1].base='other',r=>r[1].source='V1',r=>r[1].arena.promote=true]){
    const rows=sequence()
    edit(rows)
    const t=trend(rows,'arena',3)
    assert.equal(t.complete,false)
    assert.equal(t.adverse,false)
  }
  const rows=sequence()
  rows[4].active++
  assert.equal(trend(rows,'planner',3).complete,false)
  assert.equal(trend(rows,'arena',3).complete,true)
})
test('a cold-start comparison requires two negative fit-only windows, never six copies of one policy',()=>{
  const rows=sequence([-1,-1,-1,-1,-1,-1])
  assert.equal(advise(rows,[],3).retrain,true)
  const copies=structuredClone(rows)
  for(const r of copies)r.route.submitted='same'
  assert.equal(advise(copies,[],3).retrain,false)
  rows[4].route.name='patch'
  assert.equal(advise(rows,[],3).retrain,false)
  assert.equal(advise(rows,[],3).byEntry.patch.maps,64)
})
test('recompute charges and show when removing the cap helps only the incumbent',()=>{
  const make=(win,cost)=>({terrain:'board',root:winner(false),rootCost:{actions:1},trials:[
    {cost:{actions:cost},accepted:win,after:winner(win)}],best:win?0:-1,cost:{actions:cost,branches:1}})
  const rows=[{...make(true,2),probe:make(false,1),seat:0,config:{seed:99},terrain:'board'}]
  const planner=plannerGate(rows,1)
  const audit=auditSearch(rows,1,planner)
  const result=costs([{stage:1,planner,audit}])
  assert.equal(result.paidNet,0)
  assert.equal(result.fullNet,-1)
  assert.equal(result.cutoffEffect,1)
  assert.equal(result.changed,0)
  assert.equal(result.differentTrials,1)
  assert.throws(()=>auditSearch(rows,1,{...planner,lost:5}))
})
test('repeated legacy-only gains call for a new paired check, never a promotion',()=>{
  const rows=sequence()
  const group={stages:[1,2,4],base:'player',source:'V3',
    rivals:{champion:{lost:3,gained:1},v1312:{lost:2,gained:6}}}
  const result=advise(rows,[group],3)
  const conditions=result.next.map(t=>t.condition)
  assert.ok(conditions.includes('positive-only-against-legacy'))
  assert.ok(conditions.includes('same-policy-repeated'))
  assert.equal(result.retrain,false)
  rows.at(-1).incumbent='changed'
  assert.ok(!advise(rows,[group],3).next.some(t=>t.condition==='same-policy-repeated'))
})
