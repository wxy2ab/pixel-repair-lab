import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v137-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
await import('../games/mistvale/v138-intercept.js')

const base={plan:{name:'prior'},next:()=>({kind:'end'})}
function board(t,fog='off'){
  const g=createFFA({seed:135,size:3,races:[4,0,1,3],fog,townLimits:{actions:1,trade:1}})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=17
  const chief=s.units.find(u=>!u.side&&u.type==='leader')
  const add=(x,y,side,type='archer')=>Object.assign(M.spawn(s,{x,y,z:0,side,type}),{ffa:true,acted:true,mp:0})
  const wave=x=>[1,2,3].map(i=>add(x,i,i))
  return {g,s,chief,add,wave}
}
function run(g){
  const log=[],orders=[]
  const driver=M.v138Intercept(g.view(),base,k=>log.push(k))
  assert.equal(driver.plan,base.plan)
  for(let i=0;i<34&&g.s.phase==='playing';i++){
    const v=g.view(),copy=structuredClone(v)
    const a=driver.next(v)
    assert.deepEqual(v,copy)
    if(!a||a.kind==='end')break
    if(a.kind==='attack')assert.ok(M.preview(v,a.id,a.target,a.attack))
    if(a.kind==='move')assert.ok(M.moves(v,a.id).some(p=>!M.distance(a,p)))
    assert.ok(g.act(a))
    orders.push(a)
  }
  assert.equal(log.length,orders.length)
  assert.ok(log.length<=32)
  return orders
}

test('Sea defenders break up a three-army volley before any archer can fire at the lord',t=>{
  const {g,s,chief,wave}=board(t)
  const foes=wave(24)
  assert.ok(foes.every(u=>!M.inReach(s,u,chief)&&M.distance(u,chief)<=M.stats(u).mp+M.stats(u).reach))
  const orders=run(g),shots=orders.filter(a=>a.kind==='attack')
  assert.ok(shots.length>=2)
  assert.equal(shots[0].target,shots[1].target)
  assert.ok(foes.some(u=>u.hp<=0))
  assert.ok(orders.every(a=>a.kind!=='move'||a.id!==chief.id))
})

test('A bow already covering the keep takes priority over a nearby melee unit',t=>{
  const {g,s,chief,add}=board(t)
  add(27,3,1,'tidelance')
  const archer=add(27,2,2)
  assert.ok(M.inReach(s,archer,chief))
  const first=run(g).find(a=>a.kind==='attack')
  assert.equal(first.target,archer.id)
})

test('An outnumbered lord uses a ward and leaves the keep only to evade overlapping ranges',t=>{
  const {g,s,chief,wave}=board(t)
  s.units=s.units.filter(u=>u.side||u===chief)
  s.gold[0]=0
  s.bag={}
  chief.hp=24
  const foes=wave(22)
  const coverage=()=>foes.filter(u=>M.distance(u,chief)<=M.stats(u).mp+M.stats(u).reach).length
  const before=coverage(),a=run(g)
  assert.ok(a.some(o=>o.order==='ward'))
  assert.ok(a.some(o=>o.kind==='move'&&o.id===chief.id))
  assert.ok(coverage()<before)
})

test('An exhausted line can fortify and heal its lord without leaving home',t=>{
  const {g,s,chief,wave}=board(t)
  for(const u of s.units)if(!u.side&&u!==chief)u.acted=true
  chief.hp-=20
  const hp=chief.hp
  s.bag={potion:1,cloak:1,oakbalm:1,veilmist:1}
  wave(25)
  const a=run(g)
  assert.ok(a.some(o=>o.item==='potion'))
  assert.ok(a.some(o=>o.item==='oakbalm'))
  assert.ok(!a.some(o=>o.item==='veilmist'))
  assert.equal(chief.gear,'cloak')
  assert.ok(chief.hp>hp)
  assert.ok(a.every(o=>o.kind!=='move'))
})

test('Invisible archers never affect orders, and stale activations are rejected',t=>{
  const {g,s,add}=board(t,'all')
  const u=add(22,2,1)
  assert.ok(!M.explored(s,u))
  assert.deepEqual(run(g),[])
  const v=g.view(),driver=M.v138Intercept(v,base)
  assert.deepEqual(driver.next(),base.next())
  assert.equal(driver.next({...v,round:v.round+1}),null)
  assert.equal(driver.next({...v,seat:2}),null)
  assert.equal(M.v138Intercept(v,null),null)
})
