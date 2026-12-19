import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {jointOrders} from '../scripts/mistvale-evolution-joint-orders.mjs'

const get=(s,id)=>s.units.find(u=>u.id===id)
const end={kind:'end'}
function field(t,x=6,leader=false){
  const restore=installKnownForts(M)
  const g=open({seed:135,size:3,races:[0,1],fog:'off',victory:'leaders',mode:'war'})
  t.after(()=>{restore();g.dispose()})
  g.s.units=g.s.units.filter(u=>[1,2,3,4,5,7,...leader?[]:[9]].includes(u.id))
  for(const w of g.s.wild??[])Object.assign(w,{phase:'fallen',hp:0})
  Object.assign(get(g.s,leader?7:9),{x,y:12})
  return g
}
function launch(g,mode){
  const events=[],fallbacks=[],start=g.snapshot()
  const driver=jointOrders(M,{notify:e=>events.push(e),fallback:v=>{
    fallbacks.push(v)
    return {next:()=>end}
  }},null,mode)(g.view())
  assert.deepEqual(start,g.snapshot())
  const step=()=>{
    const v=g.view(),a=driver.next(v)
    if(a===end)return a
    assert.deepEqual(events.at(-1).action,a)
    assert.equal(events.at(-1).opening,events.length===1)
    assert.equal(events.at(-1).round,v.round)
    assert.ok(Number.isFinite(events.at(-1).score))
    const actor=get(v,a.id)
    assert.ok(actor&&!actor.acted&&actor.hp>0)
    if(a.kind==='move')assert.ok(M.moves(v,a.id,false).some(p=>!M.distance(a,p)))
    else if(a.kind==='attack')assert.ok(M.preview(v,a.id,a.target,a.attack))
    else assert.ok(M.skillPreview(v,a.id,a.skill,a.target))
    assert.ok(g.act(a))
    return a
  }
  return {events,fallbacks,step,driver}
}
test('focus coordinates three different units on a visible leader using actual HP between attacks',t=>{
  const g=field(t,5,true),{events,step}=launch(g,'focus')
  let hp=46
  for(let i=0;i<8&&g.s.phase==='playing';i++){
    const a=step()
    assert.notEqual(a,end)
    if(a.kind==='move')continue
    assert.equal(a.target,7)
    const after=get(g.s,7)?.hp??0
    assert.ok(after<hp)
    hp=after
  }
  assert.equal(g.result().winner,0)
  assert.deepEqual(events.filter(e=>e.stage==='focusStrike').map(e=>e.action.id),[3,4,5])
})
test('removing the intended target mid-plan cancels all queued attacks and moves',t=>{
  const g=field(t,6,true),{events,step,fallbacks}=launch(g,'focus')
  assert.equal(step().kind,'move')
  g.s.units=g.s.units.filter(u=>u.id!==7)
  assert.equal(step(),end)
  assert.equal(step(),end)
  assert.equal(events.length,1)
  assert.equal(fallbacks.length,1)
})
test('rear advances before the shield and both legally attack without a free retreat',t=>{
  const g=field(t,6),{events,step}=launch(g,'wall')
  const rear=step(),shield=step()
  assert.deepEqual(events.map(e=>e.stage),['wallRear','wallGuard'])
  assert.ok(M.canScreen(get(g.s,9),get(g.s,rear.id),get(g.s,shield.id)))
  assert.equal(step().id,rear.id)
  assert.equal(step().id,shield.id)
  assert.equal(step(),end)
  for(const a of [rear,shield]){
    assert.ok(get(g.s,a.id).acted)
    assert.equal(get(g.s,a.id).mp,0)
  }
})
test('a shield cannot follow when new obstruction makes its position unavailable',t=>{
  const g=field(t,6),{events,step}=launch(g,'wall')
  assert.equal(step().kind,'move')
  get(g.s,2).mp=0
  assert.equal(step(),end)
  assert.equal(events.length,1)
})
test('an existing rear may shoot after the guard steps in and receive a real heal',t=>{
  const g=field(t,7),{step,events,fallbacks}=launch(g,'wall')
  assert.equal(step().id,2)
  assert.equal(step().id,3)
  const hp=get(g.s,3).hp
  assert.equal(step().target,3)
  assert.ok(get(g.s,3).hp>hp)
  assert.deepEqual(events.map(e=>e.stage),['wallGuard','wallStrike','wallHeal'])
  const budget=get(g.s,2).mp
  assert.equal(step(),end)
  assert.equal(get(fallbacks[0],2).mp,0)
  assert.equal(get(g.s,2).mp,budget)
})
test('public targeting ignores hidden units, private streams and map identity',t=>{
  const g=field(t,6),v=g.view(),{w,h}=M.mapOf(v)
  for(const o of [v,v.eco])for(const key of ['seed','rng'])
    Object.defineProperty(o,key,{enumerable:true,get(){throw Error('Private observation')}})
  const natural={next:()=>end}
  for(const mode of ['wall','focus']){
    const start=jointOrders(M,{fallback:()=>natural},null,mode)
    v.fog=null
    assert.notEqual(start(v).next(v),end)
    const mask=Array(w*h).fill('0')
    for(const u of v.units)if(u.side)mask[u.y*w+u.x]='1'
    v.fog=[mask.join('')]
    assert.equal(start(v),natural)
  }
})
test('a driver cannot issue its queued orders on another turn',t=>{
  const g=field(t),{driver,events}=launch(g,'wall')
  assert.equal(driver.next({...g.view(),round:9}),null)
  assert.equal(driver.next({...g.view(),seat:1}),null)
  assert.equal(events.length,0)
})
