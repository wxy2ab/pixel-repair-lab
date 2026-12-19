import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {flank,flankPlan} from '../scripts/mistvale-evolution-duty-flank.mjs'

const end={kind:'end'}
const fallback=()=>({next:()=>end})
function field(t,{x=13,type='archer',races=[0,1]}={}){
  const g=open({seed:135,size:3,races,fog:'off',victory:'leaders',mode:'war'})
  t.after(()=>g.dispose())
  const {s}=g
  s.units=s.units.filter(u=>u.type==='leader')
  for(const w of s.wild??[])Object.assign(w,{phase:'fallen',hp:0})
  const add=(x,y,type,side=0)=>Object.assign(M.spawn(s,{x,y,z:0,type,side}),{ffa:true})
  const rider=add(6,13,'rider'),archer=add(5,11,'archer'),foe=add(x,12,type,1)
  const mage=add(5,12,'mage')
  return {s,g,foe,rider,archer,mage,add}
}

test('The main and the wing legally focus a visible target while keeping a free escape lane',t=>{
  const {g,foe,rider,archer}=field(t,{x:8,type:'priest'})
  const v=g.view(),before=structuredClone(v),saved=g.snapshot()
  const p=flankPlan(M,v)
  assert.deepEqual(v,before)
  assert.deepEqual(g.snapshot(),saved)
  assert.equal(p.wing,rider.id)
  assert.equal(p.main,archer.id)
  assert.equal(p.target,foe.id)
  assert.equal(p.x.protect,1)
  assert.ok(p.x.damage<=foe.hp&&Object.values(p.x).every(Number.isFinite))
  assert.deepEqual(p.orders.map(o=>o.stage),['mainHit','wing','wingHit'])
  assert.equal(M.distance(p.orders[1].action,p.retreat),1)
  const portable=runInNewContext('('+flankPlan.toString()+')')
  assert.deepEqual(structuredClone(portable(M,v)),p)
  const log=[]
  let fallbackCalls=0
  const driver=flank(M,{fallback:()=>{fallbackCalls++;return fallback()},notify:e=>log.push(e)})(v)
  for(const {action} of p.orders){
    const current=g.view()
    assert.deepEqual(driver.next(current),action)
    if(action.kind==='attack'){
      assert.ok(M.preview(current,action.id,action.target,action.attack))
      assert.equal(action.target,foe.id)
    }else{
      const path=M.moves(current,action.id,false).find(q=>!M.distance(q,action))
      assert.ok(path&&path.path.every(q=>M.explored(current,q)))
    }
    assert.ok(g.act(action))
  }
  assert.equal(fallbackCalls,0)
  assert.equal(driver.next(g.view()),end)
  assert.equal(fallbackCalls,1)
  assert.ok(rider.acted&&archer.acted)
  assert.equal(M.distance(rider,p.retreat),1)
  assert.deepEqual(log.map(e=>e.opening),[true,false,false])
  assert.deepEqual(log[0].x,p.x)
})

test('A kill cancels the unused follow-up rather than moving a second member to a dead target',t=>{
  const {g,foe}=field(t)
  const log=[],v=g.view(),p=flankPlan(M,v)
  const driver=flank(M,{fallback,notify:e=>log.push(e)})(v)
  assert.deepEqual(p.orders.map(t=>t.stage),['wing','wingHit','main','mainHit'])
  for(const t of p.orders.slice(0,2)){
    assert.deepEqual(driver.next(g.view()),t.action)
    assert.ok(g.act(t.action))
  }
  assert.ok(!g.s.units.some(u=>u.id===foe.id))
  assert.equal(driver.next(g.view()),end)
  assert.deepEqual(log.map(e=>e.stage),['wing','wingHit'])
})

test('A newly seen enemy covering the runner cancels the queued strike',t=>{
  const {g,add}=field(t)
  const log=[],driver=flank(M,{fallback,notify:e=>log.push(e)})(g.view())
  const first=driver.next()
  assert.equal(first.kind,'move')
  assert.ok(g.act(first))
  add(15,11,'thornbow',1)
  assert.equal(driver.next(g.view()),end)
  assert.equal(log.length,1)
})

test('A different visible enemy can pull the focus off the previous opponent in a three-side game',t=>{
  const {g,add,foe}=field(t,{x:20,races:[0,1,2]})
  const rival=add(9,12,'thornbow',2)
  const p=flankPlan(M,g.view(),{target:foe.id,side:foe.side})
  assert.equal(p.side,2)
  assert.equal(p.x.switchSide,1)
  assert.equal(p.target,rival.id)
  assert.ok(p.orders.every(({action:a})=>a.kind!=='attack'||a.target===rival.id))
})

test('A wounded runner disengages to the coverage of an available ranged unit',t=>{
  const {g,s,rider,foe,archer,mage}=field(t,{x:11})
  Object.assign(rider,{x:9,hp:8})
  const plan=flankPlan(M,g.view())
  assert.equal(plan.x.regroup,1)
  assert.equal(plan.orders.length,1)
  assert.ok(plan.x.avoided>0)
  const partner=s.units.find(t=>t.id===plan.main)
  const old=M.distance(partner,rider)
  assert.ok(g.act(plan.orders[0].action))
  assert.ok(M.distance(partner,rider)<old)
  assert.ok(M.distance(foe,rider)>M.stats(foe).reach)
  Object.assign(rider,{x:9,y:13,mp:8})
  archer.acted=mage.acted=true
  assert.equal(flankPlan(M,g.view()),null)
})

test('No intervention without a high-mobility member, an available partner and an exit',t=>{
  const {g,rider,archer,mage}=field(t)
  const v=g.view(),api=Object.create(M)
  assert.ok(flankPlan(M,v))
  api.neighbors=()=>[]
  assert.equal(flankPlan(api,v),null)
  api.neighbors=M.neighbors
  api.defensePreview=()=>({damage:1})
  assert.equal(flankPlan(api,v),null)
  rider.acted=true
  assert.equal(flankPlan(M,g.view()),null)
  rider.acted=false
  archer.acted=mage.acted=true
  assert.equal(flankPlan(M,g.view()),null)
})

test('Fog masks the target, the route and the shooting ray without reading a private stream',t=>{
  const {g,foe,rider}=field(t)
  const v=g.view(),{w,h}=M.mapOf(v)
  for(const o of [v,v.eco])Object.defineProperty(o,'rng',{get(){throw Error('Private stream')}})
  const id=p=>p.y*w+p.x,mask=Array(w*h).fill('0')
  assert.ok(flankPlan(M,v))
  mask[id(foe)]='1'
  v.fog=[mask.join('')]
  assert.ok(!M.explored(v,foe)&&M.explored(v,rider))
  assert.ok(!M.v4Visible(v).units.some(t=>t.id===foe.id))
  assert.equal(flankPlan(M,v),null)
  mask.fill('0')
  for(let y=0;y<h;y++)mask[y*w+8]='1'
  v.fog=[mask.join('')]
  assert.ok(M.explored(v,rider)&&M.explored(v,foe))
  const api=Object.create(M)
  api.defensePreview=(s,u,p)=>{assert.ok(M.explored(s,p));return null}
  assert.equal(flankPlan(api,v),null)
})

test('A forecast only stages a pair, never gives a predicted unit an attack action',t=>{
  const {g}=field(t,{x:18})
  const prediction={chance:.8,zones:[{side:1,step:3,foe:{x:15,y:11}}]}
  const v=g.view()
  assert.equal(flankPlan(M,v),null)
  assert.equal(flankPlan(M,v,{},{...prediction,chance:.2}),null)
  const p=flankPlan(M,v,{},prediction)
  assert.ok(p.x.scout&&p.x.lead>0)
  assert.equal(p.target,null)
  assert.deepEqual(p.orders.map(a=>a.stage),['wing','main'])
  for(const {action} of p.orders){
    assert.equal(action.kind,'move')
    assert.ok(g.act(action))
  }
})

test('Rejecting an opening leaves the normal driver intact on all later turns',t=>{
  const {g}=field(t)
  let count=0
  const natural=fallback(),original=()=>natural
  const build=flank(M,{fallback:original,notify:()=>assert.fail()},null,'flank',x=>{
    assert.ok(x.focus>=2)
    count++
    return false
  })
  assert.equal(build(g.view()),natural)
  assert.equal(build(g.view()),natural)
  assert.equal(count,1)
  assert.equal(flank(M,{fallback:original},null,'off')(g.view()),natural)
})
