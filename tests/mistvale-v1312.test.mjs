import assert from 'node:assert/strict'
import test from 'node:test'
import {M} from '../scripts/mistvale-v1312-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {json,panel} from '../scripts/mistvale-v1312-data.mjs'
import {ranked} from '../scripts/ranks-mistvale-v1312.mjs'
import {assess} from '../scripts/assess-mistvale-v1312.mjs'
import {label} from '../scripts/fit-mistvale-v1312.mjs'

function lane(t){
  const game=open({seed:135,size:3,races:[0,4]}),s=game.s
  t.after(()=>game.dispose())
  s.round=17
  s.units=s.units.filter(u=>u.type==='leader')
  function add(type,y,side=0){
    const u=Object.assign(M.spawn(s,{type,x:14,y,z:0,side}),{mp:0,ffa:true})
    u.hp=M.stats(u).hp
    return u
  }
  const a=add('briarbow',7),b=add('sunwing',5),v=add('thornbow',10,1)
  v.hp=14
  const strike={kind:'attack',id:a.id,target:v.id,attack:M.stats(a).attacks.findIndex(w=>w.reach>=3)}
  const plans=()=>M.v1312Options(game.view(),strike)
  return {s,game,add,b,v,strike,plans}
}
test('The same shot changes from an assist to a direct attack when the caster can finish another target',t=>{
  const {plans,b,add}=lane(t)
  const first=plans()
  assert.equal(first[0].cast.skill,'aim')
  assert.equal(first[0].x.targets,0)
  assert.equal(M.v1312Pick(first),0)
  const other=add('archer',2,1)
  other.hp=10
  b.mp=M.stats(b).mp
  const next=plans()
  assert.equal(next[0].x.gain,first[0].x.gain)
  assert.equal(next[0].x.altWalk,1)
  assert.ok(next[0].x.altKill>.9&&next[0].x.missHeal>0)
  assert.equal(M.v1312Pick(next),-1)
  b.mp=0
  assert.equal(M.v1312Pick(plans()),0)
})
test('Promotion credit is only available with a legal attack and an unpromoted caster',t=>{
  const {b,plans,game}=lane(t)
  b.xp=M.stats(b).xp-2
  assert.equal(plans()[0].x.missHeal,0)
  b.mp=M.stats(b).mp
  assert.equal(plans()[0].x.needXP,2)
  const candidate=plans()[0]
  assert.ok(candidate.x.missHeal>0)
  b.branch=1
  // The new branch may replace the skill. Isolate the promotion forecast.
  assert.equal(M.v1312Growth(game.view(),candidate).missHeal,0)
})
test('Forecasting is read-only, independent of combat dice and respects action and SP limits',t=>{
  const {game,s,b,plans,strike}=lane(t)
  b.mp=M.stats(b).mp
  const view=game.view(),copy=structuredClone(view)
  const first=M.v1312Options(view,strike)
  assert.deepEqual(view,copy)
  s.seed=91;s.rng=830
  assert.deepEqual(plans(),first)
  b.acted=true
  assert.deepEqual(plans(),[])
  b.acted=false;b.sp=0
  assert.deepEqual(plans(),[])
})
test('A hidden target cannot attract the caster or affect a visible ally’s buff valuation',t=>{
  const {b,game,add,strike}=lane(t)
  b.mp=M.stats(b).mp
  const unseen=add('archer',2,1)
  const v=game.view(),{w,h}=M.mapOf(v).layers[0]
  const fog=Array(w*h).fill('0')
  fog[unseen.x+w*unseen.y]='1'
  v.fog=[fog.join('')]
  const visible=M.v1312Options(v,strike)
  assert.ok(visible.length)
  unseen.hp=1
  assert.deepEqual(M.v1312Options(v,strike),visible)
  assert.deepEqual(M.v1312Options({...v,units:v.units.filter(u=>u.id!==unseen.id)},strike),visible)
  assert.deepEqual(M.v1312Options(v,{...strike,target:unseen.id}),[])
})
test('Only the current seat, target and turn can consume a pending follow-up',async t=>{
  const {game,v,strike}=lane(t)
  t.mock.method(M,'v1310Turn',()=>{
    let used=false
    return {next(){if(used)return {kind:'end'};used=true;return strike}}
  })
  let active=true
  const s=game.view(),create=()=>M.v1312Turn(s,M.v1312Model,true,()=>active)
  const normal=await create(),stale=await create(),cancel=await create()
  const cast=normal.next(s)
  assert.equal(cast.skill,'aim')
  assert.deepEqual(stale.next(s),cast)
  assert.deepEqual(cancel.next(s),cast)
  game.act(cast)
  const live=game.view()
  assert.equal(cancel.next({...live,round:live.round+1}),null)
  assert.equal(cancel.next({...live,seat:1}),null)
  assert.deepEqual(normal.next(live),strike)
  assert.deepEqual(stale.next({...live,units:live.units.filter(u=>u.id!==v.id)}),{kind:'end'})
  active=false
  assert.equal(cancel.next(live),null)
  assert.equal(await create(),null)
})
test('Negative effects retain the previous valuation and training separates pressure from downside',()=>{
  const x=panel('features/train').flatMap(t=>t.turns).flatMap(t=>t.slots.flat()).find(p=>p.kind==='debuff').x
  assert.equal(M.v1312Q(x),M.v1311Q(x))
  const base={score:10,noise:0,hit:10,kills:0}
  const row={base:{results:[base,base]},r:{results:[{...base,score:18,hit:7},{...base,score:4,hit:13}]},
    x:{net:2,rankEdge:4,boostAttack:1}}
  assert.deepEqual(label(row,.5),{gain:-3,pressure:-1,risk:3,safe:1,push:0})
})
test('Only training folds select weights, independent decisions use paired draws and matched quotas',()=>{
  const fit=json('fit')
  assert.equal(fit.maps,224)
  assert.ok(fit.comparison.every(c=>c.count>=fit.baseline.count))
  assert.deepEqual(M.v1312Weights,fit.weights)
  const data=ranked('exam'),stats=assess(data)
  assert.equal(stats.turns,json('exam').turns)
  for(const t of data)for(const turn of t.turns){
    assert.equal(turn.slots.length,1)
    for(const r of turn.slots[0].rows)assert.equal(r.results.length,8)
  }
  const {n,prior,final,immediate}=stats.sameCount
  assert.ok(n>0&&[prior,final,immediate].every(g=>g.n===n))
  assert.ok(Math.abs(stats.delta*stats.turns-(stats.final.raw*stats.final.n-stats.prior.raw*stats.prior.n))<.05)
})
