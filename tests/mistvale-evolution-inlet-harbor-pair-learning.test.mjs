import {test} from 'node:test'
import assert from 'node:assert/strict'
import {boost as initial} from '../scripts/mistvale-evolution-inlet-harbor-pair-forest.mjs'
import {boost} from '../scripts/mistvale-evolution-inlet-harbor-pair-continue.mjs'
import {estimate,inputs,select,chance,combine} from '../scripts/mistvale-evolution-inlet-harbor-pair-policy.mjs'
import {diagnose,feedback} from '../scripts/mistvale-evolution-inlet-harbor-pair-loop.mjs'
import {guard} from '../scripts/mistvale-evolution-inlet-harbor-pair-seed.mjs'
import {reliability} from '../scripts/mistvale-evolution-inlet-harbor-pair-train.mjs'
import {choose,order} from '../scripts/mistvale-evolution-inlet-harbor-pair-encounter-value.mjs'
const eq=assert.deepEqual
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6)
test('shared splits fit independent responses, round trip and reject bad inputs',()=>{
  const rows=Array.from({length:192},(_,j)=>({x:[1,j,j%2],y:[+(j<96),j%2],w:1}))
  const m=boost(rows)
  eq(m,boost(rows))
  eq(m.trees.length,42)
  const partial=initial(rows)
  eq(partial.trees.length,6)
  eq(m.trees.slice(0,6),partial.trees)
  eq(boost(rows,{rounds:4}),initial(rows,{rounds:4}))
  const [low,high]=estimate(JSON.parse(JSON.stringify(m)),[1,122,1])
  assert.ok(low<.06&&high>.94)
  const neutral=boost([{x:[1],y:[1],w:1},{x:[1],y:[0],w:3}])
  eq(estimate(neutral,[1]),[.25])
  assert.throws(()=>estimate(m,[1,2]))
  assert.throws(()=>estimate(m,[1,NaN,0]))
  assert.throws(()=>boost([{x:[1],w:0,y:[1]}]))
})
test('no completed reference or seed enters the live probability calculation',()=>{
  const names={board:['power'],matrix:['bonus']}
  const c={n:2,goal:'leaders',race:0,rich:2,size:4,slots:1,city:0,fog:'all',first:0,
    get seed(){throw Error('hidden configuration')},get results(){throw Error('future')}}
  const x={power:4},m={bonus:0},nx=inputs(names,c,x,m).length
  const flat=bias=>({nx,bias,trees:[]})
  const model={names,baseline:flat([.4,.03]),groups:{town:{arms:['focus'],
    live:[flat([.5,.2]),flat([.25,.1])],get search(){throw Error('offline task')}}}}
  const p=chance(model,c,x,m)
  near(p[1].save,.3);near(p[1].lose,.1);near(p[1].win,.6);near(p[1].timeout,.16)
  const rule={mode:'compete',margin:.01,cost:.1,risk:0}
  eq(select(p,'base',rule),'focus')
  eq(select(p,'base',{...rule,margin:.25}),'base')
  eq(select(p,'base',{...rule,mode:'veto'}),'base')
  eq(select(p,'focus',{mode:'keep'}),'focus')
  const stats=reliability([{results:{base:{win:false},focus:{win:true}}}],[{probabilities:p}])
  near(stats.armBrier,.16);near(stats.baseBrier,.16);near(stats.pairMSE,.64)
})
test('contact execution and postgame orderer have different information',()=>{
  const p=[{arm:'base',win:.51,timeout:0},{arm:'focus',win:.52,timeout:0,dead:.4,improve:.1,cost:[.5,.5]},
    {arm:'paired',win:.58,timeout:.3,dead:.2,improve:.6,cost:[.5,.5]}]
  eq(choose(p),'base')
  eq(order(p,false),['focus','paired'])
  eq(order(p,true),['paired','focus'])
  eq(choose([]),'base')
  eq(order([],false),[])
  const prior=[{k:'a',p:.2,cost:1},{k:'b',p:.1,cost:.5}]
  const update=[{k:'a',p:.01,cost:.8},{k:'b',p:.9,cost:.7}]
  eq(combine(prior,update,0),prior)
  eq(combine(prior,update,1)[0].k,'b')
  assert.throws(()=>combine(prior,update.slice(0,1),1))
})
test('whole terrain is excluded, including repeated maps under a different identity',()=>{
  const set=key=>[0,1].map(seat=>({i:1,seat,c:{n:2},terrain:key}))
  guard(set('a'),set('b'))
  assert.throws(()=>guard(set('a'),set('a')))
  assert.throws(()=>guard(set('a'),set('b').slice(1)))
})
test('a stalled live policy keeps the incumbent while useful search is selected',()=>{
  const attempt=hit=>({hit,spent:50})
  const rows=Array.from({length:40},(_,j)=>({i:Math.floor(j/2),batch:1,
    results:{base:{win:false,actions:100,timeout:false},veto:{win:true,timeout:false}},
    routes:{shoal:'veto',rolling:'base',auto:'base',frozen:'base',rules:'base',cautious:'base',veto:'base'},
    calls:{old:attempt(null),rolling:attempt('veto'),auto:attempt('veto'),both:attempt(null),
      linked:attempt(null),frozen:attempt(null)}}))
  eq(feedback(rows[0]),{miss:true,harm:true})
  const d=diagnose(rows)
  eq([d.player,d.planner,d.stalled],['shoal','rolling',true])
  eq(diagnose(rows.slice(0,4)).planner,'old')
  rows[0].calls.auto=attempt(null)
  eq(feedback(rows[0]),{miss:false,harm:true})
})
