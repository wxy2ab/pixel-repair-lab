import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v137-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
await import('../games/mistvale/v138-finish.js')

const base={plan:{name:'prior'},next:()=>({kind:'end'})}
function board(t,options={}){
  const g=createFFA({seed:135,size:3,races:[0,4],townLimits:{actions:1,trade:1},...options})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=17
  const lord=s.units.find(u=>u.side&&u.type==='leader')
  const chief=s.units.find(u=>!u.side&&u.type==='leader')
  const add=(x,y,type='archer',side=0)=>Object.assign(M.spawn(s,{x,y,z:0,side,type}),{ffa:true})
  return {g,s,lord,chief,add}
}
function run(g,log=[]){
  const orders=[]
  const driver=M.v138Finish(g.view(),base,k=>log.push(k))
  assert.equal(driver.plan,base.plan)
  for(let i=0;i<42&&g.s.phase==='playing';i++){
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
  assert.ok(log.length<=40)
  return orders
}

test('The firing line assembles before Surge, then concentrates on the visible lord',t=>{
  const {g,s,add,lord}=board(t)
  s.units=s.units.filter(u=>!u.side||u===lord)
  for(const y of [9,10,11,12])add(24,y)
  s.commands[0].points=3
  const log=[],a=run(g,log)
  const surge=a.findIndex(o=>o.order==='charge')
  assert.ok(surge>=2)
  assert.ok(a.slice(0,surge).every(o=>o.kind==='move'))
  assert.ok(log.slice(0,surge).every(k=>k==='assemble'))
  assert.equal(log[surge],'charge')
  const hits=a.filter(o=>o.kind==='attack')
  assert.ok(hits.length>=2)
  assert.ok(hits.every(o=>o.target===lord.id))
})

test('Elimination pursues the surviving enemy instead of abandoning the keep',t=>{
  const {g,s,add,chief}=board(t,{victory:'eliminate'})
  s.units=s.units.filter(u=>!u.side)
  const last=add(28,11,'tidelance',1)
  last.hp=1
  add(24,11)
  const orders=run(g)
  assert.ok(orders.every(o=>o.id!==chief.id))
  assert.ok(orders.some(o=>o.kind==='attack'&&o.target===last.id))
})

test('A spent shooter uses a sky horn before the target can recover',t=>{
  const {g,s,add,lord}=board(t)
  s.units=s.units.filter(u=>!u.side||u===lord)
  add(24,9)
  add(24,10)
  s.bag={skyhorn:1}
  const a=run(g)
  const horn=a.findIndex(o=>o.item==='skyhorn')
  assert.ok(horn>0)
  assert.ok(a.slice(0,horn).some(o=>o.kind==='attack'&&o.id===a[horn].id))
  assert.equal(a[horn+1].kind,'attack')
  assert.equal(a[horn+1].id,a[horn].id)
  assert.equal(a[horn+1].target,lord.id)
  assert.equal(g.winner,0)
})

test('Scouts reveal new terrain without targeting hidden enemies',t=>{
  const {g,s,lord,chief}=board(t,{fog:'all'})
  const hidden=()=>s.fog[0].split('1').length
  const initial=hidden()
  assert.ok(!M.explored(s,lord))
  const log=[],orders=run(g,log)
  assert.ok(orders.length>0)
  assert.ok(log.every(k=>k==='scout'))
  assert.ok(orders.every(o=>o.kind==='move'&&o.id!==chief.id))
  assert.equal(new Set(orders.map(o=>o.id)).size,orders.length)
  assert.ok(hidden()<initial)
})

test('An exposed lord delegates to home defense even with an enemy in reach',t=>{
  const {g,s,lord,chief,add}=board(t,{victory:'eliminate'})
  s.units=s.units.filter(u=>!u.side||u===lord)
  for(const y of [9,10,11,12])add(24,y)
  chief.hp=1
  add(chief.x+4,chief.y,'tidelance',1)
  assert.deepEqual(run(g),[])
})

test('Four-way scouting decisions ignore hidden lord HP, battle rolls and supplies',t=>{
  const {g,s}=board(t,{races:[5,0,1,3],fog:'all',victory:'eliminate'})
  const before=M.v138Finish(g.view(),base).next()
  assert.equal(before.kind,'move')
  for(const u of s.units)if(u.side){
    assert.ok(!M.explored(s,u))
    u.hp=1
    s.gold[u.side]+=100
  }
  s.rng+=100
  assert.deepEqual(M.v138Finish(g.view(),base).next(),before)
})

test('No window delegates to the original policy and stale turns are rejected',t=>{
  const {g}=board(t)
  const v=g.view(),driver=M.v138Finish(v,base,()=>assert.fail('Unexpected order'))
  assert.deepEqual(driver.next(),base.next())
  assert.equal(driver.next({...v,round:v.round+1}),null)
  assert.equal(driver.next({...v,seat:1}),null)
  assert.equal(M.v138Finish(v,null),null)
})
