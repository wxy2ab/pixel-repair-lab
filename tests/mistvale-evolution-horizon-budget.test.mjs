import test from 'node:test'
import assert from 'node:assert/strict'
import {allocate,observation,order,sample} from '../scripts/mistvale-evolution-horizon-budget.mjs'
import {totals} from '../scripts/mistvale-evolution-horizon-budget-test.mjs'
import {classify} from '../scripts/mistvale-evolution-horizon-diagnose.mjs'

const q={context:['2','war','open','guard','eliminated'],rounds:16,actions:100,
  offsets:{line:10,hire:25,growth:0}}
const result=(win,actions=80)=>({win,actions})

test('failure diagnosis separates absent, unaffordable and missed wins at the exact cap',()=>{
  const capped={limit:100,active:{won:false,spent:100}}
  assert.equal(classify(capped,{}),'noWinner')
  assert.equal(classify(capped,{line:result(false)}),'noWinner')
  assert.equal(classify(capped,{line:result(true,101)}),'tooLong')
  assert.equal(classify(capped,{line:result(true,101),hire:result(true,100)}),'missed')
  const won={limit:100,active:{won:true,spent:100}}
  assert.equal(classify(won,{hire:result(true,100)}),'won')
  assert.throws(()=>classify(won,{line:result(true,101)}))
})

test('optimization reads only original state and first legal alternatives',()=>{
  const offer={offset:10}
  const forbid=()=>{throw Error('leaked a branch result')}
  const row={players:2,original:{win:false,rounds:16,actions:100},
    first:{x:{guards:1}},results:{line:{changes:[offer,{get offset(){forbid()}}],
      get win(){forbid()},get actions(){forbid()}},hire:{changes:[]}}}
  const prior=[{arm:'duo',offset:20,get win(){forbid()}}]
  assert.deepEqual(observation(row,prior),{...q,offsets:{'once/duo':20,line:10}})
  assert.throws(()=>observation(row,[...prior,...prior]))
  assert.throws(()=>observation({...row,original:{...row.original,win:true}},prior))
})

test('predicts affordable complementary wins and replans after an actual loss',()=>{
  const history=Array.from({length:30},(_,i)=>sample(q,{
    line:result(i<17),hire:result(i<17),growth:result(i>=17)}))
  const [first]=order(history,q,180)
  assert.equal(first.arm,'line')
  assert.equal(first.backup,'growth')
  assert.ok(first.extra>0)
  assert.equal(order(history,q,120)[0].extra,0)
  assert.equal(order(history,q,100,[{arm:'line',spent:80}])[0].arm,'growth')
  const seen=[]
  const r=allocate(history,q,180,(arm,left)=>{
    seen.push([arm,left])
    return result(arm==='growth')
  })
  assert.deepEqual(seen,[['line',180],['growth',100]])
  assert.equal(r.spent,160)
  assert.equal(r.won,true)
})

test('a cut burns all remaining commands, and cannot reveal a hidden win',()=>{
  let calls=0
  const r=allocate([],q,100,()=>{calls++;return undefined})
  assert.equal(calls,1)
  assert.ok(!r.won&&r.cut)
  assert.equal(r.spent,100)
  assert.equal(r.log[0].win,undefined)
  const z=allocate([],{...q,offsets:{line:10}},10,()=>assert.fail())
  assert.equal(z.spent,0)
  assert.throws(()=>allocate([],q,100,()=>result(true,101)))
  assert.throws(()=>sample(q,{line:result(false,10)}))
})

test('exhausted choices never repeat and test counts use paired outcomes',()=>{
  const r=allocate([],q,400,()=>result(false))
  assert.equal(new Set(r.log.map(t=>t.best.arm)).size,3)
  assert.equal(r.spent,240)
  assert.ok(!r.won&&!r.cut)
  const rows=[[1,0],[0,1],[1,1]].map(([a,b])=>({budgets:Object.fromEntries(
    [1,2,4].map(k=>[k,{old:r,replan:{...r,won:!!a},active:{...r,won:!!b},limit:400,random:.5}]))}))
  const t=totals(rows)
  assert.equal(t.seats,3)
  assert.equal(t.primary,2)
  assert.deepEqual(t.stats[2],{limits:1200,random:1.5,old:{wins:0,commands:720,cut:0},
    active:{wins:2,commands:720,cut:0},replan:{wins:2,commands:720,cut:0},gained:1,lost:1})
})
