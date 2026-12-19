import test from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {archived} from '../scripts/mistvale-evolution-inlet-lance-merlin-cost.mjs'
import {labels} from '../scripts/mistvale-evolution-inlet-lance-merlin-data.mjs'
import {split} from '../scripts/mistvale-evolution-inlet-lance-merlin-school.mjs'
import {fit,reference,evaluate,summary} from '../scripts/mistvale-evolution-inlet-lance-merlin-learn.mjs'
import {forecast} from '../scripts/mistvale-evolution-inlet-lance-merlin-net.mjs'
import {pass,combine,predict} from '../scripts/mistvale-evolution-inlet-lance-merlin-joint.mjs'
import {fit as train,outcome,residual,violation} from '../scripts/mistvale-evolution-inlet-lance-merlin-joint-fit.mjs'
import {create,plan,spend,update} from '../scripts/mistvale-evolution-inlet-lance-merlin-search.mjs'
import {depth,limitDriver,more} from '../scripts/mistvale-evolution-inlet-lance-merlin-halt.mjs'
import {create as fresh,bid,teach} from '../scripts/mistvale-evolution-inlet-lance-merlin-halt-learn.mjs'
import {versionFor,rotate,evidence} from '../scripts/mistvale-evolution-inlet-lance-merlin-arena.mjs'
import {collect,totals} from '../scripts/mistvale-evolution-inlet-lance-merlin-depth.mjs'
import {score} from '../scripts/mistvale-evolution-inlet-lance-merlin-moves.mjs'

test('physical clock includes the following first seat but excludes next own activation',()=>{
  const t={offset:12,tick:15}
  const event=(tick,kind,offset=13)=>({tick,kind,offset})
  assert.deepEqual(labels(t,[event(15,'out',11),event(16,'in'),event(19,'death'),event(19,'out')],4),
    [1,0,0,1,1,1,1,1])
  assert.deepEqual(labels(t,[event(15,'out'),event(17,'in'),event(18,'death')],4),
    [1,1,1,1,1,1,0,1])
  assert.deepEqual(labels(t,[event(27,'in'),event(35,'out')],4),[0,0,0,0,0,1,0,0])
  assert.deepEqual(labels(t,[event(35,'in')],4),Array(8).fill(0))
})
test('all seats of a map stay in one block. Current map cannot train its own model',()=>{
  const sets=Array.from({length:48},(_,i)=>[i,i])
  const {training,cal}=split(sets)
  assert.deepEqual([Math.max(...training),Math.min(...cal),Math.max(...cal)],[35,36,47])
  assert.throws(()=>split(sets.slice(1)))
  assert.deepEqual([48,71,72,143,359].map(versionFor),[48,48,72,120,336])
})
test('counterfactual seats rotate separately by size and victory condition',()=>{
  const c={},m={players:3,config:{victory:'leaders'}}
  assert.deepEqual([0,1,2,3].map(()=>rotate(c,m)),[0,1,2,0])
  assert.equal(rotate(c,{...m,config:{victory:'eliminate'}}),0)
})
const examples=Array.from({length:144},(_,i)=>{
  const good=i%2
  return {x:[1,2*good-1,.5],y:[1-good,good,1-good,1-good,1,1,1-good,good],near:0,rule:1-good}
})
test('multi-head fit learns from past outcomes and portable weights preserve predictions',()=>{
  const data=examples.slice(0,120),cal=examples.slice(120)
  const {net}=fit(data,cal,14),ref=reference(data)
  assert.deepEqual(net,fit(data,cal,14).net)
  assert.equal(net.h,24)
  assert.ok(forecast(net,data[0].x).incoming>forecast(net,data[1].x).incoming+.3)
  assert.deepEqual(forecast(net,data[0].x),forecast(JSON.parse(JSON.stringify(net)),data[0].x))
  const t=summary([evaluate(net,ref,cal)])
  assert.equal(t.moves,24)
  assert.equal(t.table.incoming.positives,12)
  assert.throws(()=>fit(data,[{...cal[0],x:[1,NaN]}]))
})
test('joint labels enforce nested horizons, stationary firing, and further movement',()=>{
  const y=examples[1].y
  assert.deepEqual(outcome(y,{repeat:1,stationary:0}).slice(-3),[0,1,1])
  assert.deepEqual(outcome(y,{repeat:0,stationary:1}).slice(-3),[1,0,0])
  assert.throws(()=>outcome(y,{repeat:0,stationary:0}))
  assert.throws(()=>outcome([1,0,0,0,1,1,0,0],{repeat:0,stationary:0}))
  assert.throws(()=>outcome([0,0,1,0,1,1,0,0],{repeat:0,stationary:0}))
})
test('conditional gradients exclude later hazards when the unit has already fired',()=>{
  const p=new Float64Array(13).fill(.25)
  const r=residual(p,outcome(examples[1].y,{repeat:1,stationary:1}))
  assert.deepEqual([...r.slice(8)],[0,.25,0,0,0])
  assert.equal(r[3],-.75)
})
test('joint forecast cannot place a subset above its parent, even at extreme logits',()=>{
  for(let i=0;i<100;i++){
    const w=Array.from({length:28},(_,k)=>Math.cos(i+5*k)*40)
    const net={n:2,h:1,w},x=[1,-1]
    const y=combine(pass(net,x)),p=predict(net,x)
    assert.ok(violation(y)<1e-10)
    assert.ok(p.later<=p.repeat+1e-10)
    assert.ok(Math.abs(p.stationary+p.later-p.fire)<1e-10)
  }
  const r=examples.map(t=>({...t,y:outcome(t.y,{repeat:0,stationary:t.y[1]})}))
  const q=train(r.slice(0,120),r.slice(120),3,5)
  assert.ok(q.curve.every(Number.isFinite))
})
const c={n:3,goal:'leaders',round:7,chief:0,back:1,wall:0,fast:0,foes:2,fall:.5,ground:1,both:1}
const event={ctx:c,branch:'cover'}
const lose={win:false,timeout:false,actions:100,rounds:20,losses:30,hash:'lost'}
const win={...lose,win:true,hash:'won'}
test('identical moves share the completed trial without aliasing repeated interventions',()=>{
  const s=create(),p=plan(s,c,lose)
  assert.deepEqual(p.queue,['cover','follow'])
  assert.equal(p.arm,'keep')
  assert.throws(()=>update(s,c,lose,p,{cover:win}),/Partial/)
  update(s,c,lose,p,{cover:win,follow:lose})
  assert.equal(plan(s,c,win).arm,'cover')
  assert.equal(plan(s,c,lose).arm,plan(s,c,win).arm)
  assert.equal(s.player.all.push,undefined)
})
test('cost accounting cannot use a truncated result or trade extra casualties for faster victory',()=>{
  const t=spend(lose,{cover:{...lose,actions:101},follow:win},['cover','follow'])
  assert.deepEqual(t,{spent:200,cap:200,tried:['cover'],hits:[],win:false})
  assert.equal(spend(win,{cover:{...win,losses:31,rounds:19}},['cover']).hits.length,0)
})
test('a losing prefix can be extended and a later prefix strictly dominates both old endpoints',()=>{
  const r={players:3,goal:'leaders',b:win,results:{keep:win,cover:lose,follow:win}}
  const events=Array(4).fill(event),s=fresh(),p=bid(s,r,events),t=totals()
  const ys=[win,lose,{...win,rounds:17,losses:25,hash:'clean'},lose,win]
  assert.equal(p.auto,0)
  assert.deepEqual(p.queue,[2,3])
  collect(t,r,events,p,ys)
  assert.deepEqual([t.additional,t.fixed,t.one.lost,t.two.better,t.four.better],[1,1,1,1,0])
  assert.throws(()=>teach(s,r,events,p,ys.slice(0,3)))
  teach(s,r,events,p,ys)
  assert.equal(s.seen,1)
  assert.equal(more(s,event,4),false)
  assert.equal(depth(s,events.slice(0,1)),1)
  assert.throws(()=>limitDriver(null,{cap:5}))
})
test('movement safety prevents selling a large increase in predicted risk for pressure',()=>{
  const a={danger:.2,output:0,formation:0,shield:0,a:{advance:1,ground:0,immediate:0},y:{fall:.1}}
  assert.equal(score({},null,a,{...a,danger:.5,output:1},1),undefined)
  assert.equal(score({},null,a,{...a,y:{fall:.3}},1),undefined)
  assert.ok(score({},null,a,{...a,danger:.05},1).cover>0)
})
test('native witness requires a different landing by the same unit at the agreed offset',()=>{
  const view={ctx:c,prefix:digest([[]]),offset:1,proposed:{id:2,x:1,y:1},cover:{id:3,x:2,y:2}}
  const e={stage:'command/merlin',arm:'cover',branch:'cover',round:6,offset:1,
    ctx:c,action:view.cover,proposed:view.proposed}
  const check=()=>evidence({data:{hash:'h',trace:[[],[0,6,e.action]]},orders:[[e]]},0,
    {off:1,y:{hash:'h'}},view,'cover')
  assert.throws(check)
  e.action.id=2
  assert.equal(check().events.length,1)
})
test('archived movement features canonicalize only the sign of zero',()=>{
  const f=[-0,0,.001,-1.397,-3]
  assert.deepEqual(archived(f),JSON.parse(JSON.stringify(f)))
  for(const value of [NaN,Infinity,undefined])assert.throws(()=>archived([value]))
})
