import assert from 'node:assert/strict'
import {test} from 'node:test'
import {select,proofOf,inspect,blocks} from '../scripts/mistvale-evolution-beacon-transfer.mjs'
import {assess,grouped,verifyReceipt,divergence,pivot} from '../scripts/mistvale-evolution-beacon-transfer-audit.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {sample} from '../scripts/mistvale-evolution-beacon-transfer-repeat.mjs'
import {snapshot,measures,strata} from '../scripts/mistvale-evolution-beacon-transfer-response.mjs'

const tasks=index=>Array.from({length:36},(_,k)=>Array.from({length:k%3+2},
  (_,seat)=>({i:index*36+k,players:k%3+2,seat}))).flat()
test('Selection is by map order and size before outcomes and rotates every physical seat',()=>{
  const selected=blocks.flatMap(index=>select(index,tasks(index).reverse()))
  assert.equal(selected.length,54)
  assert.deepEqual(selected.filter(t=>t.seat===0).map(t=>t.i),
    [432,433,434,435,436,437,288,289,290,291,292,293,324,325,326,327,328,329])
  assert.throws(()=>select(7,tasks(7)))
  assert.throws(()=>select(12,tasks(12).slice(1)))
  assert.throws(()=>select(8,tasks(8).concat(tasks(8)[0])))
  const native=sample(selected.slice().reverse())
  assert.deepEqual(native.map(t=>t.i),[432,432,289,289,289,326,326,326,326])
  assert.throws(()=>sample(selected.slice(1)))
})
test('Only a training proof can become a Shared-opponent assignment',()=>{
  const t=tasks(9)[0],pool={champion:empty()}
  const load=patch=>({load:()=>({row:{i:t.i,seat:t.seat,split:'search',rival:'v1312',
    config:{seed:123,sides:2},...patch},pool})})
  assert.equal(proofOf(load(),t).row.rival,'shared')
  assert.throws(()=>proofOf(load({split:'dev'}),t))
  assert.throws(()=>proofOf(load({rival:'shared'}),t))
  assert.throws(()=>proofOf(load({config:{sides:2,seed:0x80000000}}),t))
})
const move=x=>({kind:'move',id:1,x,y:3,z:0})
function episode(x=3){
  const trace=[[0,1,move(2)],[1,1,move(x)]]
  return {terrain:'a',combat:447,events:[],moves:[],trace,hash:traceHash(trace),
    result:{commands:[1,1],winner:1,reason:'victory',losses:[1,0],rounds:1}}
}
test('A claimed no-op must agree with the independently played staged game',()=>{
  const task={key:'k',job:{seat:0,terrain:'a',players:2}}
  const check=(base,trial)=>inspect(task,{base,trial,link:digest(['k',base,trial])})
  assert.equal(check(episode(),episode()).before.win,false)
  assert.throws(()=>check(episode(),episode(4)))
  assert.throws(()=>check(episode(),{...episode(),combat:1}))
  assert.throws(()=>check(episode(),{...episode(),terrain:'b'}))
  assert.throws(()=>check(episode(),{...episode(),result:{...episode().result,winner:0}}))
})
test('First disagreement after the same prefix must be an opponent order',()=>{
  const start=episode(),other=episode(8)
  assert.equal(divergence(start,other,0).prefix,1)
  assert.equal(divergence(start,other,0).first.seat,1)
  assert.equal(divergence(start,start,0).first,null)
  assert.throws(()=>divergence(start,other,1))
  assert.throws(()=>divergence(start,{trace:start.trace.slice(0,1)},0))
})
test('Equal destination orders can follow different incoming attacks',()=>{
  const active=x=>({trace:[[1,1,move(x)],[0,2,move(2)]],
    events:[{stage:'muster',offset:1,round:2,action:move(2)}]})
  assert.equal(pivot(active(1),active(2)).sameAction,true)
  assert.equal(pivot(active(1),active(2)).samePrefix,false)
  assert.equal(pivot(active(1),active(1)).samePrefix,true)
  assert.equal(pivot(episode(),active(2)),null)
})
const effect=n=>({before:{hash:'b',win:n===-1,timeout:false},after:{hash:'a',win:n===1,timeout:false},
  moves:[{round:1,prior:move(3),action:move(2)}]})
function board(i,changes){
  return changes.map(([a,b],seat)=>({i,players:changes.length,index:12,terrain:'map'+i,seat,
    v1312:effect(a),shared:effect(b),start:{samePrefix:true}}))
}
test('Difference of marginal gains is computed within seats and independently weighted across maps',()=>{
  const rows=[...board(432,[[1,0],[1,0]]),...board(434,[[0,1],[0,0],[0,0],[0,0]])]
  const s=assess(rows)
  assert.equal(s.v1312.net,2)
  assert.equal(s.shared.net,1)
  assert.equal(s.interaction.delta,-1/6)
  assert.equal(s.interaction.balanced,-.375)
  assert.deepEqual(s.interaction.leaveOneBoardOut,[-1,.25])
  assert.equal(s.matrix.gain.same,2)
  assert.equal(s.matrix.same.gain,1)
  assert.equal(s.trigger.differentWinEffectAfterSamePivot,3)
  assert.throws(()=>grouped(rows.slice(1)))
  assert.throws(()=>grouped([...rows,rows[0]]))
  assert.throws(()=>grouped(rows.map(t=>({...t,terrain:'copy'}))))
})
test('Receipt checks all changed winners in both directions, not just the count',()=>{
  const rows=[-1,0,1].map((n,i)=>({...effect(n),link:String(i)}))
  const summary={hash:digest(rows),gained:1,lost:1}
  const check=links=>verifyReceipt(rows,summary,{links,hash:digest(summary)})
  check(['2','0'])
  assert.throws(()=>check(['2','2']))
  assert.throws(()=>check(['0']))
})
test('Only living, grounded line or armor allies count as nearby screens',()=>{
  const M={formation:t=>t.shape,distance:(a,b)=>Math.abs(a.x-b.x)}
  const own={id:1,x:1,y:1,hp:20,side:0,shape:'bow',type:'archer'}
  const ally=(id,x,options={})=>({...own,id,x,shape:'line',type:'foot',...options})
  const army=[own,ally(2,2,{type:'leader'}),ally(3,2,{hp:0}),ally(4,2,{z:1}),
    ally(5,2,{side:1}),ally(6,2,{shape:'blade'})]
  assert.equal(snapshot(M,army,1).guard,null)
  assert.equal(snapshot(M,army,1).nearby,2)
  assert.equal(snapshot(M,[...army,ally(7,3,{shape:'armor'})],1).guard,2)
  assert.equal(snapshot(M,army,3),null)
})
test('Targeted orders and end-of-turn disappearance stay separate',()=>{
  const record={windows:[{positions:[
    {replies:[{},{}],guard:null,nearby:0,lost:false},
    {replies:[],guard:1,nearby:2,lost:true}],losses:3}],
    commands:[{a:{kind:'move'},stage:'fallback',attack:false}]}
  const m=measures(record)
  assert.deepEqual([m.hits,m.lost,m.teamLost,m.focused,m.alone,m.guardNear,m.fallbackMoves],[2,1,3,1,1,1,1])
})
test('A gain against one rival where the control already wins elsewhere is marked separately',()=>{
  const rows=board(2,[[1,0],[-1,-1]])
  for(const t of rows)t.start={samePrefix:true}
  rows[0].shared.before.win=rows[0].shared.after.win=true
  const by=strata(rows)
  assert.deepEqual(by['nonwin-win'].swings,{v1312:['2-0'],shared:[]})
  assert.deepEqual(by['win-win'].swings,{v1312:['2-1'],shared:['2-1']})
  assert.equal(by['nonwin-nonwin'].n,0)
})
