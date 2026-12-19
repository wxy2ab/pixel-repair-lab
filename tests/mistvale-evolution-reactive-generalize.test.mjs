import test from 'node:test'
import assert from 'node:assert/strict'
import {recorder} from '../scripts/mistvale-evolution-adaptive-recipe.mjs'
import {generalize,matches} from '../scripts/mistvale-evolution-reactive-generalize.mjs'

function witness(menus){
  const r=recorder()
  for(const {kind,plans,choice} of menus)r.record(kind,plans,0,choice)
  return {steps:r.steps,menus}
}
const keep={name:'keep',x:{}}
const axis=(x,choice=0)=>({kind:'edit-axis',choice,plans:[keep,
  {name:'concentrate',x:{visible:1,ready:5,troops:8,guarded:4,near:8,span:1,...x}}]})
const attack=(name,target,gain)=>({name,plan:{actions:[{kind:'attack',target}]},x:{gain}})
const strike=(choice=0)=>({kind:'edit-strike',choice,plans:[attack('keep',5,0),
  attack('leader',5,7),attack('leader',choice?5:9,8)]})

test('Only prior offers at the selected rank since the preceding edit constrain a step',()=>{
  const data=witness([strike(2),strike(),strike(2),axis({near:1}),axis({near:2},1)])
  // Both strike steps used rank 1. The earlier winning offer must not be a
  // negative for the second step; rank 0 in the intervening menu also fits.
  const snapshot=structuredClone(data)
  const steps=JSON.parse(JSON.stringify(generalize(data)))
  assert.deepEqual(data,snapshot)
  assert.deepEqual(steps.map(({predicate,...step})=>step),data.steps)
  assert.deepEqual(steps.slice(0,2).map(s=>s.predicate),[
    ['sameTarget','better'],['sameTarget','better']])
  assert.equal(steps[1].offer,2)
  assert.equal(steps[1].rank,1)
  assert.equal(steps[2].predicate,undefined)
  const exported=Function('return ('+matches.toString()+')')()
  const plans=[attack('keep',17,0),attack('leader',23,8),attack('leader',17,1)]
  assert.equal(exported(steps[1].predicate,plans[1],plans),false)
  assert.equal(exported(steps[1].predicate,plans[2],plans),true)
  assert.equal(exported(steps[1].predicate,attack('leader',17,0),plans),false)
})

test('Turn, seat, actor and trace cannot separate indistinguishable public opportunities',()=>{
  const data=witness([axis({turn:4,focus:3,id:999}),axis({turn:15,focus:1,id:373},1)])
  Object.defineProperty(data,'trace',{get(){throw Error('Private trace accessed')}})
  const steps=generalize(data)
  assert.deepEqual(steps,data.steps)
  assert.equal(steps[0].offer,2)
  assert.deepEqual(generalize({steps:[],menus:[]}),[])
})

test('Axis alternatives separate delayed signals without counting unrelated menus',()=>{
  const data=witness([
    axis({near:2,visible:0}),axis({near:3}),axis({near:2},1),
    axis({near:22,ready:5}),axis({near:12,ready:7}),axis({near:24,ready:7},1),
    axis({alternatives:2,foes:14}),axis({alternatives:1,foes:11}),axis({alternatives:1,foes:12},1)
  ])
  const steps=generalize(data)
  assert.deepEqual(steps.map(s=>s.predicate),[
    ['visible','close'],['allReady','distant'],['oneFront','heavyOdds']])
  let i=0
  for(const {plans,choice} of data.menus){
    const hit=matches(steps[i].predicate,plans[1],plans)
    assert.equal(+hit,choice)
    if(hit)i++
  }
  assert.equal(i,steps.length)
})

test('A relative threshold can delay paid training until sufficient reserves exist',()=>{
  const menu=(level,price,reserve,choice=0)=>({kind:'edit-levelHero',choice,plans:[
    {name:'keep',plan:{actions:[{kind:'levelHero',method:'xp'}]}},
    {name:'levelHero',plan:{actions:[{kind:'levelHero',method:'resources'}]},x:{level,price,reserve}}]})
  const data=witness([menu(10,3,2),menu(8,3,10),menu(10,3,3,1)])
  const [{predicate}]=generalize(data)
  assert.deepEqual(predicate,['veteran','funded'])
  assert.equal(matches(predicate,menu(12,6,5).plans[1]),false)
  assert.equal(matches(predicate,menu(12,6,6).plans[1]),true)
  for(const p of [[],['unknown'],['funded','funded','funded'],['sameTarget']])
    assert.equal(matches(p,keep,[keep]),false)
})

test('Corrupt ordinals, ranks and missing menus fail before emitting a policy',()=>{
  const {steps,menus}=witness([axis({}),axis({near:2},1)])
  for(const changes of [{offer:1},{offer:3},{rank:1}])
    assert.throws(()=>generalize({steps:[{...steps[0],...changes}],menus}),/Inconsistent/)
  assert.throws(()=>generalize({steps,menus:menus.slice(0,1)}),/Incomplete/)
  assert.throws(()=>generalize({steps:[],menus}),/Inconsistent/)
})
