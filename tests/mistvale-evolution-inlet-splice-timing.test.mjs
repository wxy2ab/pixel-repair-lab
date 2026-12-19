import test from 'node:test'
import assert from 'node:assert/strict'
import {constraints,train,select,study} from '../scripts/mistvale-evolution-inlet-splice-timing-learn.mjs'
import {width,expand} from '../scripts/mistvale-evolution-inlet-splice-timing-policy.mjs'

const target={lord:0,hero:0,commander:0,ranged:1,healer:0,hp:20,first:0,kill:0,loss:0,threat:12,
  pressure:0,dealt:20,taken:6,enemyRevive:0,revive:0,protect:20,trade:21,ownLord:0}
const c={sides:4,mode:'war',fog:'off',victory:'eliminate'}
const early={round:21,offset:90,role:'bow',hp:32,index:0,picks:{trade:1,protect:1},
  options:[{...target,target:1},{...target,target:2,kill:.8}]}
const later={...early,round:35,offset:150,role:'armor',picks:{trade:1,protect:2},
  options:[...early.options,{...target,target:3,kill:.9,healer:1}]}
const demo={c,r:{events:[early,later],seat:0,i:10},samples:[{offset:150,k:'protect',delta:1}]}
const cold={weights:[.24,...Array(48).fill(0)],margin:.16}
test('the earlier opportunity is a defer constraint, not a fabricated defeat',()=>{
  const cs=constraints([demo])
  assert.deepEqual(cs.map(x=>x.kind),['defer','prefer','accept'])
  assert.equal(cs[0].v.length,width)
  const model=train([demo],cold)
  assert.deepEqual(select(model,c,demo.r.events),{offset:150,k:'protect'})
  const {old,next}=study([demo],cold,model)
  assert.deepEqual([old.unseenChoice,old.lost,next.saved],[1,0,1])
})
test('action rank is independent of where the turn appears in the trace',()=>{
  const modified={...later,offset:2,options:later.options.map(t=>({...t,target:t.target+20}))}
  const a=expand(c,later,'protect'),b=expand({...c,get seed(){throw Error('not public')}},modified,'protect')
  assert.deepEqual(a,b)
  assert.equal(a.length,width)
  assert.deepEqual(select(train([demo],cold),c,[modified]),{offset:2,k:'protect'})
})
test('a non-win on both branches is not a reason to veto a move',()=>{
  assert.deepEqual(constraints([{...demo,samples:[{offset:90,k:'trade',delta:0}]}]),[])
  assert.deepEqual(constraints([{...demo,samples:[{offset:90,k:'trade',delta:-1}]}]).map(t=>t.kind),['avoid'])
  assert.throws(()=>train([],{weights:[],margin:.16}))
})
