import test from 'node:test'
import assert from 'node:assert/strict'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {record,profile,value,rank,encode,propose} from '../scripts/mistvale-evolution-concert-repair-fit.mjs'
import {mark,compare} from '../scripts/mistvale-evolution-concert-repair-trial.mjs'
import {signature} from '../scripts/mistvale-evolution-river-distinct.mjs'

test('The rate correction penalizes inflated positive totals from a selection of mostly losses',()=>{
  const old={wins:15,losses:370,rescued:60,broken:6,n:385,extra:1}
  const trial={wins:18,losses:81,rescued:8,broken:0,n:99,extra:1}
  assert.ok(old.rescued-old.broken>trial.rescued-trial.broken)
  assert.ok(value(old,.337)<0)
  assert.ok(value(trial,.337)>value(old,.337))
  assert.ok(value({...trial,extra:2},.337)<value(trial,.337))
  assert.throws(()=>value(old,2))
})
test('Counts one earliest tested rooted edit per pair and rejects conflicting replays',()=>{
  const trace=[[0,1,{kind:'move',id:1}],[0,1,{kind:'end'}]]
  const root={win:false,winner:1,score:-.8,timeout:false,hash:traceHash(trace)}
  const trial=offset=>{
    const suffix=[[0,1,{kind:'attack',id:2}]],prefix=trace.slice(0,offset)
    return {offset,suffix,round:1,parent:-1,kind:'strategy',naturalIndex:0,b:{name:'guard'},a:{name:'levy'},
      prefix:traceHash(prefix),before:root.score,after:{winner:0,win:true,timeout:false,
      hash:traceHash(prefix.concat(suffix))},gain:1}
  }
  const row={i:0,seat:0,config:{seed:48,sides:2},rival:'champion',trace,root,
    trials:[trial(1),{...trial(0),parent:0}],probe:{trials:[trial(0),trial(0)]}}
  const r=record(row,30)
  assert.equal(r.edits.length,1)
  assert.equal(r.edits[0].offset,0)
  assert.throws(()=>record({...row,config:{seed:0x80000000}},30))
  assert.throws(()=>record({...row,root:{...root,hash:'tampered'}},30))
  assert.throws(()=>record({...row,probe:{trials:[trial(0),{...trial(0),gain:0}]}},30))
})
test('A single successful stage cannot carry the leave-one-stage-out gate',()=>{
  const rows=Array.from({length:60},(_,i)=>({stage:i<30?1:2,win:i%5===0,timeout:false,rival:'champion',
    edits:[{pair:'guard>levy',win:i!==30&&(i%5===0||i<13),timeout:false,changed:true}]}))
  const s=rank(rows)
  assert.equal(s.prior,.2)
  const a=s.alternatives[0]
  assert.equal(a.all.rescued,10)
  assert.ok(a.score>0)
  assert.equal(a.eligible,false)
  assert.equal(profile(rows.map(t=>({...t,edit:t.edits[0]}))).broken,1)
})
test('A previously fitted but unsubmitted head is blocked independently of final policy history',()=>{
  const prior={through:10,source:'a'.repeat(64),champion:{schema:1,stage:0,heads:{}},history:[]}
  const fit=encode('guard>levy',11)
  const rated={alternatives:[{pair:'guard>levy',eligible:true},{pair:'reserve>finish',eligible:true}]}
  const ordinary=propose(prior,fit,rated,[])
  assert.equal(ordinary.action,'screen-original')
  const changed=propose(prior,fit,rated,[{fit:signature(encode('guard>levy',8))}])
  assert.equal(changed.action,'screen-replacement')
  assert.deepEqual(changed.model,encode('reserve>finish',11))
  const none=propose(prior,fit,{alternatives:[]},[{fit:signature(fit)}])
  assert.equal(none.model,null)
  assert.equal(none.action,'collect-missing-outcomes')
})
test('Actual pick uses first eligible legal menu, unaffected by a later edit or the outcome',()=>{
  const options=names=>names.map(name=>({name,x:{['choice_'+name]:1}}))
  const nodes=[['battery','levy'],['guard','reserve'],['guard','reserve','levy'],['guard','levy']]
    .map((names,j)=>({options:options(names),round:j+1,offset:j*4,prefix:'p'+j}))
  const trigger=mark(nodes,encode('guard>levy',35))
  assert.deepEqual(trigger,{round:3,offset:8,prefix:'p2',choice:2,from:'guard',to:'levy'})
  assert.equal(mark(nodes,encode('guard>finish',35)),null)
})
test('First actual divergence must follow the trigger and belong to the focal seat',()=>{
  const root=[[1,1,{kind:'end'}],[0,2,{kind:'move',id:1}]]
  const trial=[root[0],[0,2,{kind:'attack',id:2}]]
  const t={offset:1,prefix:traceHash(root.slice(0,1))}
  assert.equal(compare(root,root,null,0),null)
  assert.equal(compare(root,trial,t,0).offset,1)
  assert.throws(()=>compare(root,trial,{...t,prefix:'x'},0))
  assert.throws(()=>compare(root,trial,t,1))
})
