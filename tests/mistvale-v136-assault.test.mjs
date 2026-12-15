import assert from 'node:assert/strict'
import test from 'node:test'
import {M} from '../scripts/mistvale-v135-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
await import('../games/mistvale/v136-assault.js')

function siege(t,{fog='off',x=27,n=3,mp=6}={}){
  const g=createFFA({seed:135,size:3,races:[0,4],fog,townLimits:{actions:1,trade:1}})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=24
  s.units=s.units.filter(u=>!u.side||u.type==='leader')
  const lord=s.units.find(u=>u.side)
  const units=Array.from({length:n},(_,i)=>Object.assign(
    M.spawn(s,{x,y:10+i,z:0,type:'archer',side:0}),{ffa:true,mp}))
  s.commands[0].points=3
  s.bag={tailwind:1,skyhorn:1,prism:1,hawkbrew:1}
  return {g,s,lord,units}
}
const base={index:9,plan:{name:'test'},next:()=>({kind:'end'})}

function run(g,mode){
  const trace=[],orders=[],view=g.view(),copy=structuredClone(view)
  const driver=M.v136Assault(view,base,mode,tag=>trace.push(tag))
  assert.equal(driver.plan,base.plan)
  for(let i=0;i<50;i++){
    const v=i?g.view():view
    const a=driver.next(v)
    if(!i)assert.deepEqual(view,copy)
    if(!a||a.kind==='end')break
    if(a.kind==='attack')assert.ok(M.preview(v,a.id,a.target,a.attack))
    if(a.kind==='move')assert.ok(M.moves(v,a.id).some(p=>M.distance(p,a)===0))
    assert.ok(g.act(a))
    orders.push(a)
    assert.ok(M.townCounts(g.s).actions<=1)
  }
  assert.equal(trace.length,orders.length)
  assert.ok(orders.length<=44)
  return {orders,trace}
}

test('Burst concentrates charge and supplies on the same visible lord before healing',t=>{
  const {g,lord,units}=siege(t)
  const {orders,trace}=run(g,'burst')
  assert.equal(orders[0].order,'charge')
  assert.equal(orders[0].id,units[1].id)
  assert.ok(trace.includes('prism')&&trace.includes('hawkbrew'))
  const shots=orders.filter(a=>a.kind==='attack')
  assert.ok(shots.length>=2)
  assert.ok(shots.every(a=>a.target===lord.id))
  assert.equal(g.result().winner,0)
})

test('A horn reactivates a shooter without granting another movement allowance',t=>{
  const {g,s,lord,units:[u]}=siege(t,{n:1})
  s.bag={skyhorn:1}
  s.commands[0].points=2
  lord.hp=27
  const {orders,trace}=run(g,'burst')
  assert.deepEqual(trace,['attack','skyhorn','attack'])
  assert.ok(orders.every(a=>a.id===u.id))
  assert.ok(!s.bag.skyhorn)
  assert.equal(g.result().winner,0)
})

for(const [x,order] of [[24,'march'],[21,'tailwind']]){
  test('Flank brings a depleted wave forward with '+order,t=>{
    const {g,lord}=siege(t,{x,mp:0})
    const v=g.view()
    assert.deepEqual(M.v136Assault(v,base,'burst').next(v),base.next())
    const {trace,orders}=run(g,'flank')
    assert.equal(trace[0],order)
    const moves=orders.filter(a=>a.kind==='move')
    assert.ok(moves.length>=2)
    assert.equal(new Set(moves.map(a=>M.villageKey(a))).size,moves.length)
    assert.ok(orders.some(a=>a.kind==='attack'&&a.target===lord.id))
    assert.equal(g.result().winner,0)
  })
}

test('Unexplored lords cannot trigger a raid, and stale drivers never resume',t=>{
  const {g,s,lord}=siege(t,{fog:'all'})
  assert.equal(M.explored(s,lord),false)
  for(const mode of ['burst','flank']){
    const driver=M.v136Assault(s,base,mode,()=>assert.fail('Hidden opponent'))
    assert.deepEqual(driver.next(s),base.next())
    assert.equal(driver.next({...s,round:s.round+1}),null)
    assert.equal(driver.next({...s,seat:1}),null)
    assert.equal(driver.next({...s,phase:'won'}),null)
    assert.deepEqual(M.v136Assault(g.view(),base,mode).next(g.view()),base.next())
  }
  assert.equal(M.v136Assault(s,null,'burst'),null)
  assert.equal(M.v136Assault(s,base,'v135'),base)
})
