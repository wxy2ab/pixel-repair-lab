import test from 'node:test'
import assert from 'node:assert/strict'
import {stalled,option} from '../scripts/mistvale-evolution-mandate-stalled.mjs'
import {fold} from '../scripts/mistvale-evolution-mandate-coverage.mjs'
import {select,observe,priority} from '../scripts/mistvale-evolution-mandate-refine.mjs'
import {reason} from '../scripts/mistvale-evolution-mandate-unpruned.mjs'
import {cohort} from '../scripts/mistvale-evolution-mandate-opening.mjs'
import {evidence} from '../scripts/mistvale-evolution-mandate-opening-archive.mjs'

const menu=(offset,choice=0)=>({kind:'edit-army',round:1,offset,choice,plans:['keep','guard','force'].map(name=>({name}))})
const game=(hash,win=false,rounds=20)=>({hash,win,winner:win?0:1,rounds,losses:5})
const base=()=>({players:2,seat:0,i:3,index:0,key:'map',j:0,games:Array.from({length:5},()=>game('a'))})
test('the unchanged cohort requires five losses on the identical trajectory',()=>{
  const r=base()
  assert.ok(stalled(r))
  r.games[2]=game('b')
  assert.ok(!stalled(r))
  r.games[2]=game('a',true)
  assert.ok(!stalled(r))
})
test('suppress earlier and simultaneous edits and skip attempts already made',()=>{
  const menus=[menu(0),menu(1,1),menu(1),menu(2)]
  const a=option(menus,new Set())
  assert.equal(a.offset,2)
  const b=select({menus},new Set([a.id]),{},2,1)
  assert.equal(b.offset,2)
  assert.deepEqual(b.choices.slice(0,3),[0,1,0])
  assert.notEqual(b.id,a.id)
  assert.equal(select({menus},new Set([a.id,b.id]),{},2,1),null)
})
test('the following pass can reuse a successful role and explore after a stall',()=>{
  const menus=[menu(0)]
  const stats={},first=select({menus},new Set(),stats,2,0)
  const next=select({menus},new Set([first.id]),stats,2,0)
  observe(stats,next,2,true)
  observe(stats,first,2,false)
  assert.equal(select({menus},new Set(),stats,2,0).id,next.id)
  assert.ok(priority(stats,first,2,3)>priority(stats,first,2,0))
})
test('coverage counts each seat once, retains a faster win and rejects a broken chain',()=>{
  const best=game('c',true,10),steps=[{parent:'a',result:game('b',true),accepted:true},
    {parent:'b',result:best,accepted:true},{parent:'c',result:game('d'),accepted:false}]
  const sets=[{id:'3-0',steps,best}]
  const a=base(),b={...base(),seat:1}
  const data=fold([a,b],[{name:'example',sets}])
  assert.equal(data.rows[0].best.result.hash,'c')
  assert.deepEqual(data.remaining,[[3,1]])
  assert.equal(data.summary.stages[1].solved,1)
  assert.equal(data.summary.stages[1].all,0)
  steps[2].parent='b'
  assert.throws(()=>fold([a,b],[{name:'example',sets}]))
})
test('the diagnostic distinguishes a low score from the proposal count limit',()=>{
  const ranked=[{mode:'wing',score:.8},{mode:'wall',score:.5},{mode:'hold',score:.1}]
  const brain={budget:2,margin:.1}
  assert.throws(()=>reason(ranked,'wall',brain))
  assert.deepEqual(reason(ranked,'hold',brain),{rank:3,score:.1,cutoff:true,limit:true})
  assert.equal(reason(ranked,'hold',{...brain,margin:0}).cutoff,false)
})
test('early search is restricted to tasks with no intervention in either branch',()=>{
  const attempts=['a','b'].flatMap(id=>[0,1].map(arm=>({id,arm,formation:id==='a'&&arm===0})))
  assert.deepEqual(cohort({attempts,remaining:['a','b']}),['b'])
  assert.throws(()=>cohort({attempts:attempts.slice(0,-1),remaining:['b']}))
})
test('winning menu evidence must refer to the right seat and clock',()=>{
  const action={kind:'move',id:12}
  const data={menus:[menu(0,1)],trace:[[1,1,action]]}
  assert.deepEqual(evidence(data,1).events[0].action,action)
  assert.throws(()=>evidence(data,0))
  assert.throws(()=>evidence({...data,trace:[[1,2,action]]},1))
})
