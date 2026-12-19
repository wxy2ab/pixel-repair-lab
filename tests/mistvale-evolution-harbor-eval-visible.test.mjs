import assert from 'node:assert/strict'
import {test} from 'node:test'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {inspect,witness,totals} from '../scripts/mistvale-evolution-harbor-eval-visible.mjs'
import {visible} from '../scripts/mistvale-evolution-harbor-clear.mjs'

test('Diagnostic captures an unknown cell, preserves the legacy proposal, and masks the alternate shot',()=>{
  const u={id:1,x:0,y:0,z:0,side:0,mp:1},v={id:2,x:2,y:0,z:0,side:1}
  const p={x:1,y:0,z:0},a={kind:'move',id:1,...p}
  const M={v12Orders:{volley:()=>a},moves:()=>[{...p,path:[p]}],distance:(x,y)=>Math.abs(x.x-y.x),
    mapOf:()=>({w:3,h:1,tiles:['...']}),explored:(s,q)=>q.x!==1,
    inReach:()=>true,sight:(s,x,y,tiles)=>tiles[0][1]==='.'}
  const s={side:0,fog:true,round:6},c={s,line:[u],ranked:[{lord:v}],range:new Map([[u,{reach:1}]])}
  const probes=[],spy=witness(M,probes)
  assert.deepEqual(spy.v12Orders.volley(c,s),a)
  assert.equal(visible(M).v12Orders.volley(c,s),undefined)
  assert.equal(probes[0].unknown,1)
  assert.equal(probes[0].disagreed,true)
  assert.equal(probes[0].safe,null)
  assert.equal(spy.inReach(s,u,v,2),true)
  assert.equal(probes[1].safe,false)
  s.fog=false
  assert.deepEqual(spy.v12Orders.volley(c,s),a)
  assert.equal(probes[2].disagreed,false)
})

test('A disagreement about a shot need not change an issued order or the winner',()=>{
  const end={kind:'end'},legacy=entry(end)
  function entry(a){
    const trace=[[0,1,a],[1,1,end]]
    return {data:{trace,hash:traceHash(trace),result:{commands:[1,1],winner:0,rounds:1,losses:[0,0]}}}
  }
  const probes=[{kind:'volley',fog:true,disagreed:true,unknown:2,path:0}]
  const diagnosis=inspect(legacy,legacy,0,probes)
  assert.equal(diagnosis.change,null)
  const rows=[{i:5,seat:0,active:true,diagnosis,results:{harbor:diagnosis.legacy}},{i:5,seat:1,active:false}]
  const audit=totals(rows)
  assert.deepEqual(audit.exposed,['5/0'])
  assert.deepEqual(audit.changed,[])
  assert.equal(audit.divergences.length,1)
  assert.deepEqual(audit.reversed,[])
  const move=entry({kind:'move',id:1,x:2,y:0,z:0})
  assert.equal(inspect(legacy,move,0,probes).change.offset,0)
  assert.throws(()=>inspect(legacy,move,1,probes))
})
