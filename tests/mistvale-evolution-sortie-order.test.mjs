import test from 'node:test'
import assert from 'node:assert/strict'
import {needsRebuild} from '../scripts/mistvale-evolution-sortie-fair.mjs'
import {costCurve,nextFork,fitOrder,evaluateOrder} from '../scripts/mistvale-evolution-sortie-order.mjs'

const candidate=(n,win)=>({cost:{actions:n},outcome:{win}})
test('Fortification after a branch, in the natural path or at spawn requires fair replay under fog',()=>{
  const command=[[0,1,{kind:'economy',op:'fortify'}]]
  const row={config:{fog:'partial'},trace:[]},table={flags:{fog:false},attempts:[]}
  assert.equal(needsRebuild(row,table,{}),false)
  assert.equal(needsRebuild(row,table,{eco:{forts:{'0:4,3':{side:1}}}}),true)
  assert.equal(needsRebuild({...row,trace:command},table,{}),true)
  table.attempts=[{suffix:command}]
  assert.equal(needsRebuild(row,table,{}),true)
  row.config.fog='off'
  assert.equal(needsRebuild(row,table,{}),false)
  assert.equal(needsRebuild(row,table,{fog:{}}),true)
})
test('An order only sees trigger groups, and repeated or unavailable actions cost nothing',()=>{
  const indices={squad:0,advance:0,stock:-1,rush:1}
  const order=['stock','squad','advance','rush']
  assert.equal(nextFork(indices,order,new Set([0])),1)
  const sample={indices,actions:20,attempts:[candidate(9,false),candidate(21,true)]}
  const curve=costCurve([sample],order)
  assert.equal(curve[0].wins,0)
  assert.deepEqual(curve[1],{trials:2,wins:1,calls:2,actions:30,spent:30,over:0})
  sample.attempts[1].cost.actions++
  assert.deepEqual(costCurve([sample],order)[1],{trials:2,wins:0,calls:2,actions:9,spent:31,over:1})
  assert.equal(costCurve([sample],order)[2].wins,1)
})
test('An exhausted allowance cannot skip a failed fork and cherry-pick a cheaper win',()=>{
  const row={indices:{stock:0,squad:1},actions:4,attempts:[candidate(6,false),candidate(1,true)]}
  assert.equal(costCurve([row],['stock','squad'])[1].wins,0)
  assert.equal(costCurve([row],['squad','stock'])[1].wins,1)
})
test('The searcher refits its ordering separately on four fifths of the maps',()=>{
  const samples=Array.from({length:30},(_,i)=>({i,indices:{stock:0,squad:1},actions:20,
    attempts:[candidate(8,i%5!==0),candidate(11,i%5===0)]}))
  const fit=fitOrder(samples)
  assert.equal(fit.count,720)
  assert.equal(fit.order[0],'stock')
  const study=evaluateOrder(samples)
  assert.equal(study.folds[0].order[0],'stock')
  assert.equal(study.folds[0].curve[0].wins,0)
  assert.equal(study.default[0].wins,6)
  assert.equal(study.outOfFold[0].wins,24)
  assert.equal(study.outOfFold[1].wins,30)
})
