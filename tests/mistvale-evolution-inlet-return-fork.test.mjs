import test from 'node:test'
import assert from 'node:assert/strict'
import {compare,ledger} from '../scripts/mistvale-evolution-inlet-return-fork.mjs'
import {fork} from '../scripts/mistvale-evolution-inlet-return-fork-policy.mjs'

test('a paired fork must preserve all players through R4 and diverge on our order',()=>{
  const prefix=[0,4,{kind:'end'}],other=[1,4,{kind:'end'}]
  const before=[prefix,other,[0,5,{kind:'recruit',type:'infantry'}]]
  const after=[prefix,other,[0,5,{kind:'hireHero',hero:'durn'}]]
  assert.equal(compare(before,structuredClone(before),0),null)
  assert.equal(compare(before,after,0).offset,2)
  assert.throws(()=>compare(before,after,1))
  assert.throws(()=>compare(before,[prefix,after[2]],0))
  assert.throws(()=>fork(null,null,null,null,'unavailable'))
})

test('only own orders in R5 to R12 count towards the paired window',()=>{
  const x=ledger([[0,4,{kind:'hireHero',hero:'before'}],[0,5,{kind:'hireHero',hero:'bran'}],
    [1,5,{kind:'recruit',type:'enemy'}],[0,5,{kind:'economy',op:'capital',type:'citadel'}],
    [0,6,{kind:'economy',op:'sell',type:'metal'}],[0,12,{kind:'recruit',type:'infantry'}],
    [0,13,{kind:'recruit',type:'late'}]],0)
  assert.deepEqual([x.commands,x.heroes,x.troops,x.buildings],[4,['bran'],['infantry'],[['capital','citadel']]])
  assert.deepEqual(x.spending.map(o=>o.offset),[1,3,4,5])
})
