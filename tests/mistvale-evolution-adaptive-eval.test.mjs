import test from 'node:test'
import assert from 'node:assert/strict'
import {compareMaps} from '../scripts/mistvale-evolution-adaptive-eval.mjs'

function game(i,old,win){
  function arm(w){
    return {moves:[{actions:10,hash:String(w)}],spent:10,attempts:1,
      over:false,win:w,restored:0,replayed:w?18:0}
  }
  return {stage:6,i,terrain:'board'+i,sides:i%3+2,root:20,plain:arm(old),guided:arm(win)}
}
test('One paired observation per map and all executed work billed independently',()=>{
  const sample=[game(0,true,false),game(1,false,true),game(2,false,false)]
  const t=sample[0].guided
  Object.assign(t,{spent:17,moves:[{actions:17,hash:'over'}],over:true,replayed:19})
  const report=compareMaps(sample,1)
  assert.equal(report.lost,1)
  assert.equal(report.gained,1)
  assert.equal(report.delta,0)
  assert.equal(report.p,1)
  assert.equal(report.recommend,'undecided')
  assert.deepEqual(report.arms.guided,{cap:45,work:37,extra:2,setup:60,confirmed:37,total:134})
  assert.equal(report.arms.plain.total,108)
  assert.deepEqual(report.unresolved,['6-2'])
  assert.throws(()=>compareMaps([...sample,sample[0]],1))
  assert.throws(()=>compareMaps([sample[0],{...sample[1],terrain:'board0'}],1))
  t.win=true
  assert.throws(()=>compareMaps(sample,1))
})
test('Sign test and paired interval require consistent evidence across different boards',()=>{
  for(const [win,preferred] of [[true,'guided'],[false,'plain']]){
    const rows=Array.from({length:8},(_,i)=>game(i,!win,win))
    const report=compareMaps(rows,1)
    assert.equal(report.p,2/256)
    assert.deepEqual(report.interval,win?[1,1]:[-1,-1])
    assert.equal(report.recommend,preferred)
    assert.equal(compareMaps(rows.slice(0,4),1).recommend,'undecided')
    rows[0][preferred].spent++
    rows[0][preferred].moves[0].actions++
    assert.equal(compareMaps(rows,1).recommend,'undecided')
  }
})
test('Starts beyond the original cap and understated costs cannot enter a comparison',()=>{
  const sample=game(0,false,false)
  const arm=sample.guided
  arm.spent=9
  assert.throws(()=>compareMaps([sample],1))
  arm.moves=[{actions:30},{actions:1}]
  Object.assign(arm,{spent:31,attempts:2,over:true})
  assert.throws(()=>compareMaps([sample],2))
})
