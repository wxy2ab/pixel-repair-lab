import test from 'node:test'
import assert from 'node:assert/strict'
import {compare,pathStats,stats} from '../scripts/mistvale-evolution-lineage-audit.mjs'

const a={kind:'recruit',type:'infantry',x:3,y:4}
const b={kind:'hireHero',hero:'velan'}
const move={kind:'move',x:4,y:2,id:37}
const start=[[1,2,move]],end=[[0,2,{kind:'end'}],[1,3,b],[0,3,move],[0,4,move]]
const before=[[0,2,a],[0,2,b]]
const attempt={offset:1,round:2,before:a,action:b,actual:{result:{win:false}}}

test('same basket despite movement, cell changes, opposing purchases and reversed order',()=>{
  const prior=[...start,...before,...end]
  const child=[...start,[0,2,b],[0,2,move],[0,2,{...a,x:6}],...end]
  const t=compare(0,attempt,prior,child)
  assert.deepEqual([t.sameTurn,t.sameThree,t.restored],[true,true,2])
  assert.equal(stats([t]).restoredImmediately,1)
  assert.throws(()=>compare(0,attempt,prior,[[1,2,a],...child.slice(1)]))
})
test('out-of-time, incomplete and movement forks cannot manufacture replacements',()=>{
  const prior=[...start,...before,...end]
  const child=[...start,[0,2,b],...end,[0,5,a]]
  const t=compare(0,attempt,prior,child)
  const truncated=compare(0,attempt,prior,child.slice(0,3))
  const movement=compare(0,{...attempt,before:move},[...start,[0,2,move],...end],child)
  assert.deepEqual([t.restored,t.sameThree,truncated.sameThree,movement.replacement],[null,false,null,null])
  assert.equal(stats([t,truncated,movement]).differentProduct,2)
})
test('loss proxy recovery is separate from an actual win after deterioration',()=>{
  const game=(rank,survived)=>({rank,survived,result:{win:rank===1}})
  const chain=[game(2,20),game(4,8),game(2,21),game(1,15)]
  const list=chain.slice(1).map((actual,i)=>({actual,prior:chain[i]}))
  assert.deepEqual(pathStats(list.slice(0,2)),{uphill:true,rebound:true,recovered:false,anyWin:false})
  assert.equal(pathStats(list).recovered,true)
})
