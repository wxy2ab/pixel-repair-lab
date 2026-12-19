import assert from 'node:assert/strict'
import test from 'node:test'
import {guardChoice,fitGuard,joinLabels,scoreGuard} from '../scripts/mistvale-evolution-river-guard.mjs'

const rule={feature:'army',cut:.6,rejectLow:true}
const choose=(fn,army)=>fn('strategy',[{x:{army}},{x:{army:3}}],1)
test('a veto permanently returns this match to the default controller',()=>{
  const f=guardChoice(rule)
  assert.equal(f('opening',[],2),0)
  assert.equal(f('strategy',[],0),0)
  assert.equal(choose(f,.6),0)
  assert.equal(choose(f,2),0)
  const g=guardChoice(rule)
  assert.equal(choose(g,2),1)
  assert.equal(choose(g,2),0)
  assert.equal(choose(guardChoice(rule),undefined),0)
})
test('a constant proposal needs genuine evidence to block a public context',()=>{
  const labels=Array.from({length:40},(_,i)=>({
    b:{hall:0,heroes:1,shooters:0,slot:0,cash:2,risk:0,contact:0,pressure:0,
      foes:0,army:i<20?.6:1,local:.5,promoted:0},
    get seed(){throw Error('ID leak')},swing:i<20?-1:1,gain:0
  }))
  assert.deepEqual(fitGuard(labels),rule)
  assert.equal(fitGuard(labels.slice(9)),null)
  assert.equal(fitGuard(labels.map(l=>({b:l.b,swing:1,gain:0}))),null)
})
test('joined continuations include original wins, rejected edits and no-op games',()=>{
  const trigger={choice:1,round:5,at:0}
  const original={i:0,seed:32,seat:0,win:true,candidate:false,trigger,root:'a',hash:'b',
    timeout:false,candidateTimeout:true}
  const t={seed:32,seat:0,kind:'strategy',choice:1,at:0,swing:-1,gain:-1,naturalIndex:0,
    rooted:true,b:{round:5,army:.5}}
  const rows=[original,{...original,i:1,seed:33,trigger:null,hash:'a',candidate:true,candidateTimeout:false}]
  const pairs=joinLabels(rows,[t])
  const r=scoreGuard(pairs,()=>rule)
  assert.deepEqual([r.games,r.wins,r.protectedWins,r.skipped,r.timeouts],[2,2,1,1,0])
  const s=scoreGuard(pairs,()=>null)
  assert.deepEqual([s.wins,s.lost,s.taken,s.timeouts],[1,1,1,1])
  for(const bad of [{at:1},{choice:2},{swing:1},{seat:1},{seed:33},{rooted:false}]){
    assert.throws(()=>joinLabels(rows,[{...t,...bad}]))
  }
  assert.throws(()=>joinLabels(rows,[]))
  assert.throws(()=>joinLabels(rows,[t,t]))
})
