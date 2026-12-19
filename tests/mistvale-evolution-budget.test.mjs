import test from 'node:test'
import assert from 'node:assert/strict'
import {affordable,allowance} from '../scripts/mistvale-evolution-budget.mjs'
import {prefixResult,rescore} from '../scripts/mistvale-evolution-budget-audit.mjs'

const parent=(length,offsets)=>({
  trace:{length},
  nodes:offsets.map(offset=>({origin:{offset},offset:offset+5}))
})

test('Each arm pays for its own actions against the same rounded root allowance',()=>{
  const root={cost:{actions:11}}
  assert.equal(allowance(root,3,{actions:0}),25)
  assert.equal(allowance(root,3,{actions:25,branches:2}),0)
  assert.equal(allowance(root,3,{actions:31,branches:1}),-6)
})

test('A long accepted replay changes the suffix estimate without enlarging the root budget',()=>{
  const remaining=allowance({cost:{actions:2415}},4,{actions:3907})
  assert.equal(remaining,3338)
  const best=parent(4351,[107,1012,1013,2841])
  const pool=Object.freeze([3,0,2,1].map(at=>Object.freeze({at})))
  const choices=affordable(pool,best,remaining)
  assert.equal(choices.length,2)
  assert.equal(choices[0],pool[0])
  assert.equal(choices[1],pool[2])
})

test('When nothing fits, all shortest checkpoint replays remain eligible in original order',()=>{
  const best=parent(100,[10,80,30,80])
  const pool=[{at:0},{at:3},{at:1,choice:2},{at:2},{at:1,choice:1}]
  for(const remaining of [19,0,-23]){
    const choices=affordable(pool,best,remaining)
    assert.equal(choices.length,3)
    assert.equal(choices[0],pool[1])
    assert.equal(choices[1],pool[2])
    assert.equal(choices[2],pool[4])
  }
  assert.deepEqual(affordable(pool,best,90),pool)
  assert.deepEqual(affordable([],best,-1),[])
})

test('Rescoring charges failed branches and cannot skip an over-budget continuation',()=>{
  const root={win:false,hash:'original',attacks:3,turns:2,score:-.85,timeout:false}
  const after={...root,score:.82,hash:'won',win:true}
  const change={kind:'strategy',round:5,a:{name:'guard'},b:{name:'levy'},before:root.score}
  const trials=[{...change,accepted:false,after:root,cost:{actions:3}},
    {...change,accepted:true,after,cost:{actions:6}},
    {...change,before:after.score,accepted:false,after,cost:{actions:1}}]
  const path={trials,root,cost:{branches:3}}
  const short=prefixResult(path,8)
  assert.deepEqual([short.actions,short.branches,short.unchanged,short.outcome],[3,1,1,root])
  const just=prefixResult(path,9)
  assert.equal(just.outcome,after)
  assert.deepEqual(just.turningPoint,{branch:2,kind:'strategy',round:5,from:'levy',to:'guard'})
  assert.equal(prefixResult(path,Infinity).actions,10)
  const row={...path,probe:path,seat:0,config:{seed:1,sides:2},rootCost:{actions:3}}
  const score=rescore([row],4,.75)
  assert.equal(score.gate.base.wins,1)
  assert.equal(score.gate.gained,0)
  assert.deepEqual(score.work.base,score.work.candidate)
  assert.throws(()=>rescore([{...row,config:{seed:0x80000000}}],4,.75))
  assert.throws(()=>rescore([{...row,probe:{...path,root:{...root,hash:'changed'}}}],4,.75))
})
