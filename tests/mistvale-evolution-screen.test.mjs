import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {installScreen} from '../scripts/mistvale-evolution-screen.mjs'

const end={kind:'end'}
const weights=min=>({weights:{screen:{min}}})
function board(t){
  const g=open({seed:135,size:3,races:[0,1],fog:'off'})
  t.after(()=>g.dispose())
  const {s}=g
  s.units=s.units.filter(u=>u.type==='leader')
  const chief=s.units.find(u=>!u.side)
  const add=(x,y,side=1,type='archer')=>Object.assign(M.spawn(s,{type,x,y,z:0,side}),{ffa:true})
  const foes=[add(4,12),add(4,11)]
  for(const u of foes)u.acted=true
  const prior={plan:{name:'base'},next:()=>end}
  const api=Object.create(M)
  api.v1313Turn=()=>prior
  installScreen(api)
  const turn=(min=2)=>api.v1313Turn(g.view(),weights(min))
  return {api,g,s,chief,add,foes,prior,turn}
}

test('Recruit only after the parent ends, on the legal hex that reduces both public shots',t=>{
  const {g,s,chief,foes,prior,turn}=board(t)
  const forecast=()=>foes.map(u=>M.expected(M.forecast(s,u,chief,M.stats(u).attacks[0]).attacker))
  const before=forecast(),gold=s.gold[0]
  const original={kind:'order',order:'ward',id:chief.id}
  let calls=0
  prior.next=()=>++calls===1?original:end
  const driver=turn()
  assert.equal(driver.plan,prior.plan)
  assert.equal(driver.next(g.view()),original)
  const view=g.view(),save=structuredClone(view),action=driver.next(view)
  assert.deepEqual(view,save)
  assert.deepEqual(action,{kind:'recruit',type:'infantry',x:3,y:12,z:0})
  assert.ok(g.act(action))
  const guard=s.units.at(-1)
  assert.equal(s.gold[0],gold-M.stats(guard).cost)
  assert.ok(foes.every(u=>M.canScreen(u,chief,guard)))
  assert.ok(forecast().every((d,i)=>d<before[i]))
  assert.equal(driver.next(g.view()),end)
  assert.equal(driver.next(view),end)
  assert.equal(calls,2)
  assert.equal(turn().next(),end)
})

test('A spare infantry move takes precedence over an equally useful paid recruit',t=>{
  const {g,s,chief,foes,turn,add}=board(t)
  const guard=add(2,11,0,'infantry')
  const gold=s.gold[0]
  const a=turn().next()
  assert.deepEqual(a,{kind:'move',id:guard.id,x:3,y:12,z:0})
  assert.ok(g.act(a))
  assert.equal(s.gold[0],gold)
  assert.ok(foes.every(u=>M.canScreen(u,chief,guard)))
  assert.equal(turn().next(),end)
})

test('Early screening can reserve one affordable recruit ahead of the usual draft',t=>{
  const {api,g,chief,prior,foes}=board(t)
  let calls=0
  prior.next=()=>{calls++;return end}
  const driver=api.v1313Turn(g.view(),{weights:{screen:{min:1,early:true}}})
  const a=driver.next(g.view())
  assert.equal(a.kind,'recruit')
  assert.equal(calls,0)
  assert.ok(g.act(a))
  assert.ok(foes.every(u=>M.canScreen(u,chief,g.s.units.at(-1))))
  assert.equal(driver.next(g.view()),end)
  assert.equal(calls,1)
})

test('Hidden, out-of-range and magical shots cannot contribute to the minimum',t=>{
  const {g,s,foes,turn,api}=board(t)
  const view=g.view(),p=foes[1],{w,h}=M.mapOf(view)
  const index=p.x+p.y*w
  view.fog=['0'.repeat(index)+'1'+'0'.repeat(w*h-index-1)]
  assert.ok(!M.explored(view,p))
  assert.equal(api.v1313Turn(view,weights(2)).next(),end)
  assert.equal(api.v1313Turn(view,weights(1)).next().kind,'recruit')
  Object.assign(p,{x:6,y:12})
  assert.equal(turn().next(),end)
  Object.assign(p,{x:4,y:13,type:'mage'})
  assert.equal(turn().next(),end)
  s.gold[0]=0
  assert.equal(turn(1).next(),end)
})

test('The standalone installer preserves disabled policies, cancellation, and stale-turn checks',async t=>{
  const {api,g,prior,turn}=board(t)
  const v=g.view()
  assert.equal(api.v1313Turn(v,{}),prior)
  for(const min of [0,-1,7,1.5,'2',null])assert.equal(turn(min),prior)
  const local={v1313Turn:()=>Promise.resolve(prior)}
  runInNewContext('('+installScreen.toString()+')(local)',{local})
  assert.equal(await local.v1313Turn(v,weights(2),true,()=>false),null)
  let active=true
  const driver=await local.v1313Turn(v,weights(2),true,()=>active)
  for(const patch of [{side:1},{round:v.round+1},{seat:1},{chapter:999},{phase:'won'}])
    assert.equal(driver.next({...v,...patch}),null)
  active=false
  assert.equal(driver.next(v),null)
})
