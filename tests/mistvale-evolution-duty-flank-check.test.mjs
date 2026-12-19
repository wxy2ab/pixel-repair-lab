import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {commonTurn,counts,dir,offsetCombat,run,validate}
  from '../scripts/mistvale-evolution-duty-flank-check.mjs'

test('Exactly nine combat streams with deterministic 32-bit wrapping',()=>{
  const seeds=Array.from({length:9},(_,j)=>offsetCombat(0xffffffff,j))
  assert.equal(seeds[0],0xffffffff)
  assert.equal(seeds[1],0x9e3779b8)
  assert.equal(new Set(seeds).size,9)
  for(const x of [NaN,9,-1,1.5,'0'])assert.throws(()=>offsetCombat(7,x))
  for(const x of [-1,0x100000000,Infinity])assert.throws(()=>offsetCombat(x,1))
})

test('Matched counts exclude selected stream 0 and preserve both directions of change',()=>{
  const pair=(stream,a,b)=>({stream,control:{win:a,hash:'a'},flank:{win:b,hash:a===b?'a':'b'}})
  const rows=[pair(0,false,true),pair(1,true,true),pair(2,true,false),
    pair(3,false,true),pair(4,false,false)]
  const summary={pairs:4,control:2,flank:2,gained:1,lost:1,both:1,neither:1,changed:2}
  assert.deepEqual(counts(rows),summary)
  assert.deepEqual(counts(rows.reverse()),summary)
})

test('Extra orders elsewhere do not shift the opposing turn comparison',()=>{
  const a=[1,4,{kind:'move',id:5,x:3,y:2}],b=[1,4,{kind:'end'}]
  const prior=[0,4,{kind:'end'}],strike=[1,4,{kind:'attack',id:5,target:6,attack:0}]
  const control={trace:[prior,a,b]},flank={trace:[[0,4,{kind:'move'}],prior,a,strike,b]}
  const diff=commonTurn([control,flank],4,1)
  assert.equal(diff.same,1)
  assert.deepEqual(diff.firstDifferent,[{action:b[2],offset:2},{action:strike[2],offset:3}])
  const equal=commonTurn([control,structuredClone(control)],4,1)
  assert.equal(equal.same,2)
  assert.deepEqual(equal.firstDifferent,[null,null])
})

function fixture(){
  const action={kind:'move',id:1,x:3,y:4,z:0}
  const make=win=>{
    const trace=[[0,1,{kind:'promote',id:1,branch:1}],[0,1,win?action:{kind:'end'}]]
    return {combat:31,terrain:'board',trace,hash:traceHash(trace),
      events:win?[{round:1,action,stage:'wing',offset:1,opening:true}]:[],
      result:{winner:win?0:1,commands:[2,0],losses:[1,2],rounds:1,reason:'expedition'}}
  }
  const base=make(false),trial=make(true)
  return {job:{proof:{row:{seat:0,terrain:'board'}},base},trial,pair:structuredClone([base,trial])}
}
test('Reference alignment binds both full trajectories, results, branch metadata and the original setup',()=>{
  const {job,trial,pair}=fixture()
  const out=validate(job,trial,pair,0)
  assert.equal(out.first,1)
  assert.equal(out.flank.win,true)
  assert.equal(out.control.win,false)
  for(const change of [
    p=>p[0].combat++,p=>p[1].terrain='another',p=>p[0].trace[0][2].branch++,
    p=>p[1].events[0].stage='main',p=>p[1].result.losses[1]++,p=>p[0].result.rounds++,
    p=>p[1].events[0].offset=0,p=>p[0].events.push({})
  ]){
    const other=structuredClone(pair)
    change(other)
    assert.throws(()=>validate(job,trial,other,0))
  }
})

test('Shifted strategies may replan but must agree before the first live intervention',()=>{
  const {job,trial,pair}=fixture()
  for(const t of pair){
    t.combat=offsetCombat(job.base.combat,6)
    t.trace[0][2].branch=2
    t.hash=traceHash(t.trace)
  }
  pair[1].result.winner=1
  assert.equal(validate(job,trial,pair,6).flank.win,false)
  pair[1].trace[0][2].branch=1
  pair[1].hash=traceHash(pair[1].trace)
  assert.throws(()=>validate(job,trial,pair,6))
})

test('When archived, the training witness reproduces the same approach and different attack opportunity',
  {skip:!existsSync(join(dir,'summary.json'))},()=>{
    const {rows,summary,mechanism:m}=run({verify:true})
    assert.equal(rows.length,9)
    assert.equal(summary.shifted.pairs,8)
    assert.equal(m.round,15)
    assert.equal(m.common,5)
    assert.equal(m.control.after.canAttack,false)
    assert.equal(m.flank.after.canAttack,true)
    assert.deepEqual(m.control.after.attacker,m.flank.after.attacker)
    assert.ok(m.flank.actions.some(a=>a.attacker.id===m.main&&a.target.id===m.hit.id))
  })
