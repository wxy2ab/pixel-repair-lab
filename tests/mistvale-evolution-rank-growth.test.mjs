import assert from 'node:assert/strict'
import test from 'node:test'
import {category} from '../scripts/mistvale-evolution-adaptive-recipe.mjs'
import {program,divergence,checkPrefix,growth} from '../scripts/mistvale-evolution-rank-growth.mjs'

// Synthetic menus. The existing player can already choose a nonzero
// index before the growth program first disagrees with that decision.
const empty={classifier:{version:1,trees:{}},split:{}}
function train(round,foes,choice=0,types=['march','vigor']){
  const x={turn:round,sides:2,troops:7,foes}
  const plans=['ironhide',...types].map((type,j)=>({
    name:j?'train':'keep',x,plan:{actions:[{kind:'economy',op:'train',type}]}
  }))
  return {kind:'edit-train',plans,round,choice,offset:2*(round-1)}
}
function prefer(m,j){
  const label=i=>JSON.stringify(category(m.plans[i]))
  const trees={[m.kind]:{[label(0)]:{[label(j)]:1}}}
  return {classifier:{version:1,trees},split:{}}
}
const later={get kind(){throw Error('Decided from a future menu')}}

test('Compare against shared choices, not zero, and stop at the first true disagreement',()=>{
  assert.deepEqual(program,{base:'shared','line.growth':'spearhead'})
  const opening=train(1,0,2),line=train(2,7,2)
  const policy=prefer(opening,2),copy=structuredClone([opening,line])
  assert.deepEqual(divergence(policy,[opening,line,later]),
    {at:1,kind:'edit-train',round:2,offset:2,from:2,to:1})
  assert.deepEqual([opening,line],copy)
  assert.throws(()=>divergence(policy,[{...opening,choice:0}]),/shared menu/)
  const natural=train(1,7,1,['vigor'])
  assert.deepEqual(divergence(prefer(natural,1),[natural]),
    {at:0,kind:'edit-train',round:1,offset:0,from:1,to:0})
})

test('Reuse matching terminal paths even with edits, including off-phase and non-growth choices',()=>{
  assert.equal(divergence(empty,[]),null)
  const menus=[train(1,0,1),train(2,12,1),train(3,1,1),train(4,7,1)]
  assert.equal(divergence(prefer(menus[0],1),menus),null)
  assert.equal(divergence(empty,menus.slice(0,3).map(m=>({...m,choice:0}))),null)
  const x={turn:1,sides:2,troops:7,foes:7}
  const option=type=>({name:type,x,plan:{actions:[{kind:'economy',op:'capital',type}]}})
  const town={kind:'edit-capital',plans:[option('haven'),option('citadel')],choice:0,round:1,offset:0}
  assert.equal(divergence(empty,[town]),null)
  const bond={kind:'edit-bond',round:1,offset:0,choice:0,plans:[
    {x,name:'keep'},{name:'bond',x:{...x,powerGain:2,reachGain:0}}
  ]}
  assert.deepEqual(divergence(empty,[town,bond]),{at:1,kind:'edit-bond',round:1,offset:0,from:0,to:1})
})

test('Prefix checks include opposing actions and the offer itself but allow a new suffix',()=>{
  const menus=[train(1,0,2),train(2,7,2)]
  const action=m=>m.plans[m.choice].plan.actions[0]
  const before={terrain:'map',combat:67,menus,
    trace:[[0,1,action(menus[0])],[1,1,{kind:'end'}],[0,2,action(menus[1])]]}
  const edit=divergence(prefer(menus[0],2),menus)
  const after=structuredClone(before)
  after.menus[1].choice=1
  after.trace[2][2]=action(after.menus[1])
  after.trace.push([0,2,{kind:'end'}])
  checkPrefix(before,after,edit)
  for(const mutate of [
    g=>g.combat++,g=>g.terrain='new',g=>g.trace[1][0]=0,
    g=>g.menus[0].choice=1,g=>g.menus[1].choice=2,
    g=>g.menus[1].offset++,g=>g.menus[1].plans[0].x.foes++
  ]){
    const changed=structuredClone(after)
    mutate(changed)
    assert.throws(()=>checkPrefix(before,changed,edit))
  }
})

test('Reject oversubscription before reading the panel or launching workers',async()=>{
  for(const threads of [0,1.5,3])await assert.rejects(growth({threads}))
})
