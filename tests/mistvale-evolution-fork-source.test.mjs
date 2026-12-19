import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {root} from '../scripts/mistvale-evolution-jobs.mjs'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {source,scan} from '../scripts/mistvale-evolution-fork-source.mjs'

const archive=join(root,'training/mistvale/evolution')
const batch=k=>existsSync(join(archive,'routing/search/batch-'+k+'/outcomes.json'))
function noPlay(t){
  for(const key of ['v1311Turn','v1312Turn','v1313Turn'])
    t.mock.method(M,key,()=>assert.fail('Unexpected driver during replay'))
}

test('The source rejects non-training namespaces and ambiguous indices',()=>{
  for(const name of ['dev-1','final','6','river','search-00','search--1','search-0/..',7,null])
    assert.throws(()=>source(name),/training group/)
})

test('River tasks retain the 128 scheduled physical seats, including remnant turns',t=>{
  if(!existsSync(join(archive,'reactive/control/summary.json')))return t.skip('No River control archive')
  noPlay(t)
  const input=source(),worker=source('7',{worker:true})
  assert.equal(input.tasks.length,128)
  assert.deepEqual(input.tasks.map(t=>t.i),Array.from({length:128},(_,i)=>i))
  assert.equal(worker.key,input.key)
  assert.deepEqual(worker.tasks,input.tasks)
  const task={...input.tasks[3]}
  const record=worker.load(task)
  assert.deepEqual(input.load(task),record)
  assert.ok(record.base.result.remnantTurns.some(n=>n>0))
  assert.equal(record.proof.row.seat,task.seat)
  assert.ok(record.proof.pool.champion)
  assert.throws(()=>input.load({...task,seat:(task.seat+1)%task.players}),/Assignment/)
  assert.throws(()=>input.load({...task,players:1}),/Assignment/)
  const expected=record.base.trace.filter(([s,,a])=>s===task.seat&&a.kind==='recruit').length
  assert.equal(scan(record),expected)
  assert.ok(expected>0)
})

test('Both search books are complete rotations and worker loads are independent',t=>{
  if(!batch(0)||!batch(1))return t.skip('No complete routing training books')
  noPlay(t)
  const keys=new Set()
  for(const k of [0,1]){
    const group='search-'+k
    const input=source(group),worker=source(group,{worker:true})
    keys.add(input.key)
    assert.equal(input.key,worker.key)
    assert.deepEqual(input.tasks,worker.tasks)
    assert.equal(input.tasks.length,108)
    for(const [i,rows] of Map.groupBy(input.tasks,r=>r.i)){
      assert.ok(i>=36*k&&i<36*(k+1))
      assert.deepEqual(rows,Array.from({length:rows[0].players},(_,seat)=>({i,players:rows.length,seat})))
    }
    const task={...input.tasks[1]}
    const expected=input.load(task),copy=worker.load(task)
    assert.deepEqual(copy,expected)
    assert.equal(copy.proof.row.rival,'v1312')
    assert.equal(copy.proof.row.split,'search')
    copy.proof.row.config.seed=0
    copy.proof.pool.champion.stage=-1
    copy.base.trace.length=0
    worker.tasks[1].seat=-1
    assert.deepEqual(worker.load(task),expected)
    assert.throws(()=>input.load({...task,i:36*(1-k)}),/Assignment/)
  }
  assert.equal(keys.size,2)
})

test('The visitor sees only the requested own actions and first orders at their pre-action offsets',t=>{
  if(!batch(0))return t.skip('No routing training book')
  noPlay(t)
  const input=source('search-0',{worker:true})
  const task=input.tasks[1],record=input.load(task)
  const {trace,hash}=record.base,kinds=['recruit','hireHero','turn']
  const expected=[]
  const seen=new Set()
  for(const [offset,[seat,round,action]] of trace.entries()){
    if(seat!==task.seat)continue
    const first=!seen.has(round)
    seen.add(round)
    if(first||kinds.includes(action.kind))expected.push({offset,round,first,action})
  }
  const actual=[]
  const count=scan(record,({offset,round,first,action,view})=>{
    assert.equal(view.seat,task.seat)
    assert.equal(view.side,0)
    assert.equal(view.round,round)
    assert.equal(view.phase,'playing')
    assert.equal(view.config.seed,0)
    assert.equal(view.rng,undefined)
    actual.push({offset,round,first,action:{...action}})
    action.kind='other'
    view.units.length=0
  },kinds)
  assert.deepEqual(actual,expected)
  assert.equal(count,expected.length)
  assert.ok(actual.some(e=>e.first)&&actual.some(e=>!e.first))
  assert.equal(traceHash(trace),hash)
  assert.equal(scan(record,()=>assert.fail('Unexpected selection'),['missing']),0)
  const all=['turn',...new Set(trace.map(([,,a])=>a.kind))]
  assert.equal(scan(record,undefined,all),record.base.result.commands[task.seat])
})

test('Recomputed hashes cannot hide incomplete turns, wrong seats or a changed final result',t=>{
  if(!batch(0))return t.skip('No routing training book')
  noPlay(t)
  const input=source('search-0',{worker:true}),record=input.load(input.tasks[0])
  const original=M.v4Visible
  function corrupt(change,pattern){
    const base=structuredClone(record.base)
    change(base)
    base.hash=traceHash(base.trace)
    assert.throws(()=>scan({...record,base},undefined,[]),pattern)
    assert.equal(M.v4Visible,original)
  }
  corrupt(b=>b.combat++,/combat stream/)
  corrupt(b=>b.trace[0][0]++,/physical seat/)
  corrupt(b=>b.trace[0][1]++,/Changed round/)
  corrupt(b=>b.trace.pop(),/Incomplete control/)
  corrupt(b=>b.trace.push(b.trace.at(-1)),/after terminal/)
  corrupt(b=>b.result.losses[0]++,/terminal position/)
  assert.throws(()=>scan(record,()=>{throw Error('Visitor rejected')},['turn']),/Visitor rejected/)
  assert.equal(M.v4Visible,original)
  record.base.trace.pop()
  assert.throws(()=>scan(record),/control commands/)
})
