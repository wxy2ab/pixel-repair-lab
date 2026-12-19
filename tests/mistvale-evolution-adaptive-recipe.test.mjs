import test from 'node:test'
import assert from 'node:assert/strict'
import {recorder,executeRecipe} from '../scripts/mistvale-evolution-adaptive-recipe.mjs'

const market=(id,branch,name='keep',type='market')=>({name,x:{turn:7,focus:2},
  plan:{actions:[{id,x:3,y:17,kind:'economy',op:'upgrade',index:13,type,branch}]}})
const upgrade=[market(1,1),market(1,2,'branch')]
const other=[market(1,1,'keep','mill'),market(1,2,'branch','mill')]

test('Rule counts only matching public offers, without live IDs, coordinates or seeds',()=>{
  const r=recorder()
  r.record('strategy',[],1,2)
  r.record('edit-upgrade',upgrade,0,0)
  r.record('edit-upgrade',other,0,0)
  r.record('edit-upgrade',upgrade,0,1)
  r.record('edit-upgrade',upgrade,0,1)
  assert.deepEqual(r.steps[0],{kind:'edit-upgrade',
    from:{name:'keep',kind:'economy',op:'upgrade',type:'market',branch:1},
    to:{name:'branch',kind:'economy',op:'upgrade',type:'market',branch:2},offer:2,rank:0})
  assert.equal(r.steps[1].offer,1)
  const copy=JSON.parse(JSON.stringify(r.steps)),policy=executeRecipe(copy)
  const offers=[market(9,1),market(9,2,'branch')]
  assert.equal(policy.decide('strategy',[],2),2)
  assert.equal(policy.decide('edit-upgrade',offers),0)
  assert.equal(policy.decide('edit-upgrade',other),0)
  assert.equal(policy.decide('edit-upgrade',offers),1)
  assert.equal(policy.decide('edit-upgrade',offers),1)
  assert.equal(policy.decide('edit-upgrade',offers),0)
  assert.equal(policy.used(),2)
  assert.deepEqual(copy,r.steps)
})
test('Rank is within a matching class and a missing candidate cannot advance the rule',()=>{
  const first={name:'keep'},move=(focus,span)=>({name:'redirect',x:{focus,span}})
  const r=recorder()
  r.record('edit-axis',[first,move(1,3)],0,0)
  r.record('edit-axis',[first,move(1,3),move(2,3)],0,2)
  assert.deepEqual(r.steps,[{kind:'edit-axis',from:first,to:{name:'redirect',span:3},rank:1,offer:1}])
  const p=executeRecipe(r.steps)
  assert.equal(p.decide('edit-axis',[first,move(3,3),move(4,1)]),0)
  assert.equal(p.used(),0)
  assert.equal(p.decide('edit-axis',[first,move(3,3),move(2,1),move(1,3)]),3)
  assert.equal(p.used(),1)
})
test('Invalid edit evidence cannot be silently transformed into a rule',()=>{
  assert.throws(()=>recorder().record('edit-upgrade',upgrade,1,0))
  assert.throws(()=>recorder().record('edit-upgrade',upgrade,0,2))
})
