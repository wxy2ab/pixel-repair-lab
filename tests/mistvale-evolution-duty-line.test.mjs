import assert from 'node:assert/strict'
import test from 'node:test'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {roster} from '../scripts/mistvale-evolution-duty-roster.mjs'
import {linePlan} from '../scripts/mistvale-evolution-duty-line.mjs'
import {followLine,lineStrike} from '../scripts/mistvale-evolution-duty-support.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
const get=(s,id)=>s.units.find(t=>t.id===id)
function field(){
 const g=open({seed:135,size:3,races:[0,1],fog:'off',victory:'leaders',mode:'war'})
 g.s.units=g.s.units.filter(u=>[1,2,3,4,5,7,9].includes(u.id))
 for(const w of g.s.wild??[])Object.assign(w,{phase:'fallen',hp:0})
 return g
}
const forecast={chance:.85,zones:[{own:{x:12,y:12},foe:{x:15,y:12},side:1,step:3,score:.6,utility:.5}]}
import {duty} from '../scripts/mistvale-evolution-duty-policy.mjs'
function setup(t,x){
  const restore=installKnownForts(M),g=field()
  t.after(()=>{restore();g.dispose()})
  Object.assign(get(g.s,9),{x,y:12})
  return g
}
const physical=s=>M.forecast(s,get(s,9),get(s,3),M.stats(get(s,9)).attacks[0]).attacker
test('rear moves first, legal escort follows, real damage changes before ranged fire',t=>{
  const g=setup(t,5),s=g.s,v=g.view(),before=structuredClone(v)
  const roles=roster(M,v),p=linePlan(M,v,roles,null)
  assert.deepEqual(v,before)
  assert.deepEqual(p.actions.map(a=>a.id),[3,2])
  assert.equal(p.x.covered,1)
  g.act(p.actions[0])
  const prior=physical(s)
  assert.equal(M.canScreen(get(s,9),get(s,3),get(s,2)),false)
  assert.ok(M.moves(g.view(),2,false).some(a=>M.distance(a,p.actions[1])===0))
  g.act(p.actions[1])
  const after=physical(s)
  assert.equal(M.canScreen(get(s,9),get(s,3),get(s,2)),true)
  assert.equal(prior.damage,4)
  assert.equal(after.damage,2)
  assert.equal(prior.chance,after.chance)
  assert.ok(after.tactics.some(t=>t.label.en==='Screen'&&t.percent===-25))
  assert.ok(!prior.tactics.some(t=>t.label.en==='Screen'))
  const shot=lineStrike(M,g.view(),p,roles,3)
  assert.equal(shot.action.target,9)
  g.act(shot.action)
  assert.equal(get(s,3).mp,0)
  assert.equal(get(s,3).acted,true)
  assert.equal(lineStrike(M,g.view(),p,roles,3),null)
  const follow=lineStrike(M,g.view(),p,roles,2)
  if(get(s,9)?.hp>0){
    assert.equal(follow.action.id,2)
    g.act(follow.action)
    assert.equal(get(s,2).acted,true)
  }
})
test('spent rear unit keeps its position while the screen comes forward',t=>{
  const g=setup(t,5)
  get(g.s,9).y=14
  // The priest is also a ranged attacker. Remove that alternative to
  // isolate the case of an escort protecting the spent archer.
  g.s.units=g.s.units.filter(u=>u.id!==4)
  Object.assign(get(g.s,3),{acted:true,mp:0})
  const v=g.view(),r=roster(M,v)
  const p=linePlan(M,v,r,null)
  assert.deepEqual(p.actions.map(a=>a.id),[2])
  g.act(p.actions[0])
  assert.ok(M.canScreen(get(g.s,9),get(g.s,3),get(g.s,2)))
  assert.equal(lineStrike(M,g.view(),p,r,3),null)
})
test('medic occupies a real adjacent square without displacing a shield or claiming mitigation',t=>{
  const g=setup(t,18),v=g.view(),r=roster(M,v,forecast)
  const p=linePlan(M,v,r,forecast)
  assert.equal(p.x.step,3)
  assert.equal(p.x.covered,0)
  assert.equal(p.x.moved,1)
  for(const a of p.actions)g.act(a)
  const wall=get(g.s,p.guard),rear=get(g.s,p.gun)
  assert.ok(M.canScreen(forecast.zones[0].foe,rear,wall))
  const heal=followLine(M,g.view(),p,r,'medic')
  assert.equal(heal.action.id,4)
  g.act(heal.action)
  assert.equal(M.distance(wall,get(g.s,4)),1)
  wall.hp-=7
  const hp=wall.hp
  g.act({kind:'end'})
  g.act({kind:'end'})
  assert.equal(wall.hp-hp,M.stats(get(g.s,4)).heal)
})
test('no genuine shield or no movement budget yields no escort plan',t=>{
  const g=setup(t,18),s=g.s
  get(s,2).mp=0
  for(const state of [{mp:0},{mp:5,type:'rider'}]){
    Object.assign(get(s,2),state)
    const v=g.view()
    assert.equal(linePlan(M,v,roster(M,v),forecast),null)
  }
})
test('the driver keeps the original attack, adds cover, and never grants extra movement after firing',t=>{
  const g=setup(t,6)
  g.s.units=g.s.units.filter(u=>u.id!==4)
  g.act({kind:'end'})
  g.act({kind:'end'})
  assert.equal(g.s.round,2)
  const calls=[],shots=[{kind:'attack',id:3,target:9,attack:0},{kind:'end'}]
  const fallback=()=>({next:()=>shots.shift()})
  const driver=duty(M,{fallback,notify:t=>calls.push(t)},null)(g.view())
  const a=driver.next(g.view())
  assert.equal(a.kind,'attack')
  g.act(a)
  if(get(g.s,9)?.hp>0){
    const escort=driver.next(g.view())
    assert.equal(escort.kind,'move')
    assert.equal(escort.id,2)
    g.act(escort)
    assert.ok(M.canScreen(get(g.s,9),get(g.s,3),get(g.s,2)))
    assert.equal(calls[0].stage,'guard')
    assert.ok(get(g.s,3).acted)
  }
})
