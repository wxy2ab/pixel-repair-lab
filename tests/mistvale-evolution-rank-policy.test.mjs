import test from 'node:test'
import assert from 'node:assert/strict'
import {category} from '../scripts/mistvale-evolution-adaptive-recipe.mjs'
import {player} from '../scripts/mistvale-evolution-relay-policy.mjs'
import {gate} from '../scripts/mistvale-evolution-rank-policy.mjs'
import {checkPrefix} from '../scripts/mistvale-evolution-rank-gate.mjs'

function axis({turn=1,city=1,near=12,ready=4,visible=0,foes=0}={}){
  const x={turn,city,foes,troops:7,sides:3}
  const options=[1,3].map(span=>({name:'redirect',
    x:{...x,ready,near,visible,guarded:1,region:3,focus:2,span}}))
  return {kind:'edit-axis',plans:[{name:'keep',x},...options],choice:0,offset:turn*10}
}
function train(turn=1){
  const x={turn,city:1,foes:0,troops:7,sides:3}
  const plan=type=>({actions:[{kind:'economy',op:'train',type}]})
  return {kind:'edit-train',plans:[{name:'keep',plan:plan('march'),x},
    {name:'train',plan:plan('vigor'),x}],choice:0,offset:turn*10+1}
}
function policy(...rules){
  const trees={}
  const label=p=>JSON.stringify(category(p))
  for(const [{kind,plans},choice,leaf=1] of rules)
    trees[kind]={[label(plans[0])]:{[label(plans[choice])]:leaf}}
  return {classifier:{version:1,trees},split:{}}
}
const run=(decide,menus)=>menus.map(({kind,plans})=>decide(kind,plans,0))
const template=p=>player(p,{base:'shared',axis:'flank'})

test('first real proposal commits to the full sharedAxis controller across menus and turns',()=>{
  const p=policy([train(),1]),events=[]
  const menus=[axis({ready:1}),axis({turn:2}),train(2),axis({turn:5,visible:1,near:3,foes:2}),train(5)]
  const copy=structuredClone(menus)
  const choices=run(gate(p,events),menus)
  assert.deepEqual(choices,[0,2,1,1,1])
  assert.deepEqual(choices,run(template(p),menus))
  assert.deepEqual(events,[{kind:'edit-axis',mode:'opening',city:true,shared:0,proposed:2,choice:2,accepted:true}])
  assert.deepEqual(menus,copy)
  assert.deepEqual(checkPrefix(p,menus),{at:1,offset:20,...events[0]})
})

test('rejecting a war map, a non-axis edit or a nonzero shared vote binds the whole game to base',()=>{
  for(const [p,menu,shared] of [
    [policy([train(),1]),axis({city:0}),0],
    [policy([train(),1]),train(),1],
    [policy([axis(),1]),axis(),1],
    [policy([axis(),2]),axis(),2]
  ]){
    const events=[]
    const menus=[menu,axis({turn:3}),train(3)]
    assert.deepEqual(run(gate(p,events),menus),[0,0,0])
    assert.equal(events.length,1)
    assert.equal(events[0].accepted,false)
    assert.equal(events[0].shared,shared)
    assert.equal(events[0].choice,0)
    assert.equal(checkPrefix(p,menus).accepted,false)
  }
})

test('a dissenting unelected ballot does not create a divergence or consume the decision',()=>{
  const p=policy([axis(),1,['ready',1,1,0]])
  const events=[],choose=gate(p,events)
  const held=[axis({ready:1}),axis({turn:2,ready:1})]
  assert.deepEqual(run(choose,held),[0,0])
  assert.equal(events.length,0)
  assert.equal(checkPrefix(p,held),null)
  const short=axis({turn:3,visible:1,near:2,foes:12})
  assert.deepEqual(run(choose,[short]),[1])
  assert.equal(events[0].mode,'pressure')
  assert.equal(events[0].accepted,true)
  assert.equal(events[0].shared,0)
})

test('per-game state is isolated and a malformed natural prefix fails closed',()=>{
  const p=policy(),a=gate(p),b=gate(p)
  assert.deepEqual(run(a,[axis({city:0})]),[0])
  assert.deepEqual(run(b,[axis()]),[2])
  assert.deepEqual(run(a,[axis()]),[0])
  assert.throws(()=>checkPrefix(p,[{...axis(),choice:2}]),/natural prefix/)
  assert.throws(()=>b('edit-axis',axis().plans,1),/natural plan/)
})
