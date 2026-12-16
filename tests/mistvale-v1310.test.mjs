import assert from 'node:assert/strict'
import test from 'node:test'
import {M} from '../scripts/mistvale-v1310-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {label} from '../scripts/fit-mistvale-v1310.mjs'
import {json,panel,trainJob} from '../scripts/mistvale-v1310-data.mjs'

test('The same-turn selector penalizes adverse rolls and leaves zero to the normal commander',()=>{
  const w={value:[5],risk:[['thin',.5,10,1]],margin:1,penalty:.5}
  const thin={x:{thin:.3}},safe={x:{thin:.8}}
  assert.equal(M.v1310Pick([thin],w),-1)
  assert.equal(M.v1310Pick([thin,safe],w),1)
  assert.equal(M.v1310Pick([safe],{...w,margin:4.5}),-1)
  assert.equal(M.v1310Pick([],w),-1)
})

test('Counterfactuals share the same four draws and a lucky spike is capped',()=>{
  const row=(...values)=>({results:values.map((score,draw)=>({draw,score}))})
  const base=row(5,8,10,-9),same=label(base,base)
  assert.equal(same.utility,0)
  const spike=label(row(900,-2,0,-19),base)
  const flat=label(row(10,13,15,-4),base)
  assert.equal(spike.lower,3)
  assert.equal(spike.payoff,4.5)
  assert.ok(flat.utility>spike.utility)
  const wrong=structuredClone(base)
  wrong.results[2].draw=77
  assert.throws(()=>label(wrong,base))
})

function twoArchers(t){
  const g=open({seed:135,size:3,races:[0,4]})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=17
  s.units=s.units.filter(u=>u.type==='leader')
  const add=(x,y,type,side=0)=>Object.assign(M.spawn(s,{x,y,z:0,type,side}),{mp:0,ffa:true})
  const a=add(14,7,'archer'),b=add(13,7,'archer'),v=add(14,10,'infantry',1)
  s.commands[0].points=0
  v.hp=28
  return {g,s,a,b,v}
}
test('A focus pair spends two distinct attacks in one turn with no order points',t=>{
  const {g,s,v}=twoArchers(t),view=g.view(),prior=structuredClone(view)
  const events=[],memory={}
  const driver=M.v1310Turn(view,{memory,select:rows=>rows.findIndex(p=>p.kind==='focus'),track:k=>events.push(k)})
  assert.deepEqual(view,prior)
  assert.equal(driver.plan.name,'focus')
  const first=driver.next(view)
  assert.equal(first.target,v.id)
  assert.ok(g.act(first))
  if(v.hp){
    const second=driver.next(g.view())
    assert.notEqual(second.id,first.id)
    assert.equal(second.target,v.id)
    assert.ok(g.act(second))
    assert.equal(events.at(-1),'focus/complete')
  }
  assert.equal(s.commands[0].points,0)
  assert.equal(driver.next({...g.view(),round:18}),null)
  assert.ok(!('pending' in memory))
})
test('A second shot is discarded when the enemy dies, and cancellation is immediate',async t=>{
  const {g,s,v}=twoArchers(t),events=[]
  const select=rows=>rows.findIndex(p=>p.kind==='focus')
  let on=true
  const model={memory:{},select,track:k=>events.push(k)}
  const pilot=await M.v1310Turn(g.view(),model,true,()=>on)
  const first=pilot.next(g.view())
  assert.ok(g.act(first))
  s.units=s.units.filter(u=>u.id!==v.id)
  const action=pilot.next(g.view())
  assert.notEqual(action?.target,v.id)
  assert.equal(events.at(-1),'focus/early')
  on=false
  assert.equal(pilot.next(g.view()),null)
  assert.equal(await M.v1310Turn(g.view(),model,true,()=>false),null)
})

test('No invisible enemy, treasury or future roll enters the single-turn model',t=>{
  const cfg=Array.from({length:25},(_,i)=>trainJob(1,i).config).find(c=>c.fog==='all')
  const g=open(cfg)
  t.after(()=>g.dispose())
  const {s}=g,hidden=s.units.filter(u=>u.side&&!M.explored(s,u))
  assert.ok(hidden.length)
  const before=M.v1310Proposals(s)
  for(const u of hidden)u.hp=1
  s.gold[1]=5000
  s.rng=42
  assert.deepEqual(M.v1310Proposals(s),before)
})

test('All nine families have training examples and the released actor matches the archive',()=>{
  assert.deepEqual(json('fit/2').weights,M.v1310Weights)
  const arms=json('fit/2').byKind
  for(const k of M.v1310Names.slice(1))assert.ok(arms[k]>0)
  for(const k of ['train/1','train/2','school'])for(const t of panel(k)){
    for(const g of t.groups)for(const r of g.rows.slice(1)){
      assert.equal(r.results.length,4)
      assert.ok(Number.isFinite(M.v1310Q(r.x)))
      for(const field of ['seed','rng','id','seat','race','winner','roll','hash'])assert.ok(!(field in r.x))
    }
  }
})
