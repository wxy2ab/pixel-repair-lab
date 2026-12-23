import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,advance} from '../games/jianghan/engine.js'
import {regular,pair,pop} from '../games/jianghan/core.js'
import {auto} from '../games/jianghan/war-ai.js'
import {canTrain,fee} from '../games/jianghan/war-camp.js'

test('Ports, stud towns and the mountain arsenal unlock and field native units on a normal start',()=>{
  const s=newGame({auto:true,scenario:'standard',seed:2})
  const watch={C09:'horse',C13:'navy',C14:'navy',C17:'crossbow',C23:'horse'}
  const observed=new Set()
  for(let i=0;i<12;i++){
    advance(s)
    for(const [id,kind] of Object.entries(watch)){
      const c=s.cities[id]
      if(c.troops[kind]>0 && canTrain(c,kind))observed.add(id)
    }
  }
  for(const id of Object.keys(watch))assert.ok(observed.has(id),id)
})

test('A full garrison can turn its unused reserves into marines without converting its commercial port',()=>{
  const s=newGame(), c=s.cities.C13
  Object.assign(c.buildings,{hall:2,barracks:2,dock:2})
  c.port='commercial'
  const before={people:pop(c),reserve:c.reserve,wood:c.wood,iron:c.iron}
  assert.equal(regular(c),100)
  auto(s,c.owner)
  const batch=c.training[0]
  assert.equal(batch.kind,'navy')
  const cost=fee(c,'navy',batch.n)
  assert.equal(c.reserve+batch.n,before.reserve)
  assert.equal(c.ledger.mobilize,cost.cash+c.recruits*2+(c.scout?20:0))
  assert.equal(c.wood,before.wood-cost.wood)
  assert.equal(c.iron,before.iron-cost.iron)
  assert.equal(pop(c),before.people)
  assert.equal(c.port,'commercial')
  assert.equal(c.troops.navy,0)
})

test('Independent towns keep a cavalry intake open while the stable is being built',()=>{
  const s=newGame(), c=s.cities.C23
  assert.equal(canTrain(c,'horse'),false)
  auto(s,c.owner)
  assert.ok(c.reserve>=30)
  assert.equal(c.training.some(t=>t.kind==='horse'),false)
})

test('A frontier patrol needs a hostile, open route, keeps the garrison and pays for supplies',()=>{
  for(const condition of ['ready','peace','closed','short']){
    const s=newGame(), c=s.cities.C23, other=s.cities.C22
    c.troops.horse=30
    if(condition!=='peace')s.wars.push(pair(c.owner,other.owner))
    if(condition==='closed')s.blocked.push('E22')
    if(condition==='short')c.grain=pop(c)*2
    const grain=c.grain
    auto(s,c.owner)
    if(condition!=='ready'){
      assert.equal(c.march,null)
      assert.equal(c.grain,grain)
      continue
    }
    assert.equal(c.march.type,'blockade')
    assert.equal(c.march.units.horse,30)
    assert.equal(c.grain,grain-c.march.n)
    assert.ok(regular(c)-c.march.n>=s.factions[c.owner].rearguard)
  }
})

test('A visible troop buildup can alert the adjacent seat without access to private marching orders',()=>{
  const draft=(size,hidden)=>{
    const s=newGame(),c=s.cities.C10,d=s.cities.C01
    d.openingArmy=size
    if(hidden)d.march={type:'assault',to:c.id}
    auto(s,c.owner)
    return c.recruits
  }
  assert.ok(draft(220,false)>draft(150,false))
  assert.equal(draft(150,false),draft(150,true))
})

test('A county seat protects its electoral bid when considering a paid patrol',()=>{
  for(const [size,expected] of [[155,0],[160,0],[180,20],[220,60],[250,60]]){
    const s=newGame(),c=s.cities.C04
    c.troops.spear+=size-regular(c)
    s.wars.push(pair('F2','F3'))
    auto(s,'F2')
    assert.equal(c.march?.n??0,expected)
    if(expected)assert.equal(c.march.type,'blockade')
    assert.ok(regular(c)-expected>=Math.min(size,160))
  }
})
