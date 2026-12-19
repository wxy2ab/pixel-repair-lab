import assert from 'node:assert/strict'
import test from 'node:test'
import {preserve} from '../scripts/mistvale-evolution-pressure-pair.mjs'
import {classify,count} from '../scripts/mistvale-evolution-pressure-lines.mjs'
import {summarize} from '../scripts/mistvale-evolution-pressure-audit.mjs'
import {turns} from '../scripts/mistvale-evolution-pressure-report.mjs'

test('guard and rear stay until the next turn without changing real movement',()=>{
  const v={round:8,side:0,units:[1,2,3].map(id=>({id,side:0,hp:4,mp:5}))}
  const original={kind:'end'},action={id:1,kind:'move',x:5,y:1}
  const edit={round:8,original,action,target:{id:2},stage:'interpose'}
  const events=[],states=[]
  const ctx={notify:e=>events.push(e),fallback:()=>({next:s=>{
    states.push(s.units.map(t=>t.mp))
    return original
  }})}
  const start=preserve({},ctx,edit,0,[]),d=start(v)
  assert.deepEqual(d.next(v),action)
  assert.deepEqual(d.next(v),original)
  const next={...v,round:9}
  assert.deepEqual(start(next).next(next),original)
  assert.deepEqual(states,[[5,5,5],[0,0,5],[5,5,5]])
  assert.deepEqual(v.units.map(t=>t.mp),[5,5,5])
  assert.equal(events.length,1)
})
test('invalid planned consumables release both reserved units before a real action',()=>{
  const v={round:8,side:0,units:[1,2].map(id=>({id,side:0,hp:4,mp:5}))}
  const original={kind:'end'},action={id:1,kind:'move',x:5,y:1},log=[]
  const edit={round:8,original,action,target:{id:2},stage:'interpose'}
  const ctx={notify:()=>{},fallback:s=>({next:()=>s.units[0].mp?original:{kind:'use',id:2,item:'elixir'}})}
  const d=preserve({usable:()=>false},ctx,edit,0,log)(v)
  assert.deepEqual(d.next(v),action)
  assert.deepEqual(d.next(v),original)
  assert.equal(log.length,1)
})
test('changes of angle and prior guard loss are separate from leaving a post',()=>{
  const r={direct:0,formation:true,ranged:1,absent:0}
  const rows=[r,{...r,formation:false},{...r,ranged:0},{...r,absent:1},{...r,direct:1}]
  assert.deepEqual(rows.map(classify),['differentAngle','left','noPhysicalShot','guardGone','screened'])
  assert.equal(count(rows).held,4)
})
test('a missing rear on both sides is not a common landing',()=>{
  const record={lost:1,end:null,attack:0,moved:0,target:1,focus:1,hits:2,ranged:0,others:0,chief:0,losses:1}
  const audit=summarize([{control:record,trial:record,swung:0}])
  assert.equal(audit.sameEnd,0)
  assert.equal(audit.saved,0)
})
test('the review limits the instruction excerpt to this seat and round',()=>{
  const move={kind:'move',id:4,x:2,y:1}
  const trace=[[0,3,move],[1,3,move],[1,3,{kind:'attack',id:4,target:5}],[2,3,move]]
  assert.deepEqual(turns(trace,1),[['move',4,[2,1]],['attack',4,5]])
})
