import test from 'node:test'
import assert from 'node:assert/strict'
import {pressure,infer} from '../scripts/mistvale-evolution-pressure.mjs'
import {pilot,reposition,advantage} from '../scripts/mistvale-evolution-pressure-policy.mjs'
import {response,horizons} from '../scripts/mistvale-evolution-pressure-data.mjs'
import {top} from '../scripts/mistvale-evolution-pressure-fit.mjs'
import {retry,retryFeatures,approve,train,compare} from '../scripts/mistvale-evolution-pressure-cycle.mjs'
import {answer} from '../scripts/mistvale-evolution-pressure-hard.mjs'
import {improve} from '../scripts/mistvale-evolution-pressure-ledger.mjs'

function fixture(){
  const us={id:1,x:1,y:0,z:0,hp:22,mp:4,side:0,type:'bow'}
  const foe={...us,id:2,side:1,x:6}
  const s={phase:'playing',side:0,round:7,units:[us,foe],config:{seed:801},rng:6,gold:[3,2]}
  const landing=x=>({x,y:0,z:0,cost:x-1,path:[{x,y:0,z:0}]})
  const map={rules:{},tiles:['.......']}
  const M={v4Visible:v=>v,mapOf:()=>map,explored:(v,p)=>p.x!==5,
    stats:u=>({mp:u.mp,hp:25,reach:2,attacks:[{damage:8,strikes:1,reach:2}]}),
    skills:{frost:{kind:'attack'},heal:{kind:'heal'}},skillPoints:()=>1,abilities:()=>[],skillTargets:()=>[],
    formation:u=>u.type==='guard'?'line':'bow',moves:()=>[landing(4),landing(3)],
    groundPower:()=>0,evasion:()=>20,distance:(a,b)=>Math.abs(a.x-b.x),neighbors:()=>[],
    canScreen:(a,b,c)=>c.type==='guard'&&c.x>b.x&&c.x<a.x,targets:()=>[],preview:()=>({attacker:{}})}
  const head={base:0,trees:[['gap',2,2,-2]],calibration:{a:1,b:0}}
  const model=Object.fromEntries(['target','focus','lost','ranged','soon'].map(k=>[k,head]))
  return {s,M,model,map,order:{kind:'move',id:1,x:4,y:0,z:0}}
}
test('only primary hostile attacks count, and only nonmagical ranged attacks count as coverable',()=>{
  const {M,s}=fixture(),t={hits:0,ranged:0},seen=new Map([[1,t]])
  const hit=(kind,skill)=>response(M,s,{id:2,target:1,kind,skill},seen)
  hit('skill','heal')
  hit('move')
  hit('attack')
  M.preview=()=>({attacker:{magic:true}})
  hit('attack')
  hit('skill','frost')
  response(M,s,{id:2,target:5,kind:'attack'},seen)
  assert.deepEqual(t,{hits:3,ranged:1})
})
test('labels stop at three observed reply windows and do not transfer to a new unit',()=>{
  const p=[0,0,0,2].map(hits=>({rows:[{id:1,hits,ranged:0,survives:true},
    {id:2,hits:0,ranged:0,survives:false}]}))
  horizons(p)
  assert.deepEqual(p.map(t=>t.rows[0].y.soon),[0,1,1,1])
  assert.deepEqual(p.map(t=>t.rows[0].y.focus),[0,0,0,1])
  assert.deepEqual(p[1].rows[1].y,{target:0,focus:0,ranged:0,lost:1,soon:0})
})
test('ranking is fractional at boundaries and excludes turns without the requested event',()=>{
  const rows=[0,1,0,0].map(y=>({y,p:.5}))
  assert.equal(top(rows,1),.25)
  assert.equal(top(rows.toReversed(),3),.75)
  assert.equal(top(rows.filter(t=>!t.y),3),null)
  assert.equal(top(rows,10),1)
})
test('hidden opponents, seed and identities do not enter the score',()=>{
  const {M,s,model}=fixture()
  s.fog=true
  const base=pressure(M,s)[0]
  s.units.push({...s.units[1],id:888,x:5})
  s.units[0].id=54
  s.config.seed=977
  Object.defineProperty(s,'rng',{get(){throw Error('rng')}})
  const trial=pressure(M,s)[0]
  assert.deepEqual(trial.x,base.x)
  assert.deepEqual(infer(model,trial.x),infer(model,base.x))
  assert.equal(trial.id,54)
  assert.equal(trial.x.foes,1)
})
test('ordinary moves can be changed without a second action or mutating the observation',()=>{
  const {M,s,order,model}=fixture(),copy=structuredClone(s),budget={used:0}
  const t=reposition(M,s,order,model,budget)
  assert.equal(t.action.x,3)
  assert.equal(t.x.length,56)
  assert.ok(t.gain.saved>0)
  assert.equal(budget.used,1)
  assert.deepEqual(s,copy)
})
test('do not sacrifice a current attack, skill, capture, unseen path or leader order',()=>{
  for(const mode of ['attack','spell','village','path','leader']){
    const {M,s,order,model,map}=fixture()
    if(mode==='attack')M.targets=v=>v.units[0].x===4?[2]:[]
    if(mode==='spell'){
      M.abilities=()=>['heal']
      M.skillTargets=v=>v.units[0].x===4?[1]:[]
    }
    if(mode==='village')map.tiles=['....v..']
    if(mode==='path'){
      s.fog=true
      const moves=M.moves()
      moves[1].path.push({x:5,y:0})
      M.moves=()=>moves
    }
    if(mode==='leader')s.units[0].type='leader'
    assert.equal(reposition(M,s,order,model,{used:0}),null,mode)
  }
})
test('a healthy shield values its own escape less, and moving danger to the lord costs more',()=>{
  const a={x:{screen:0,health:1,evasion:0,cover:0,screened:0,recover:0,forward:0,gap:3},
    p:{soon:.4},risk:.9,chief:.2,others:0}
  const b={...a,risk:.5}
  const v=advantage(a,b).value
  assert.ok(advantage({...a,x:{...a.x,screen:1}},b).value<v)
  assert.ok(advantage(a,{...b,chief:.5}).value<0)
})
test('a pilot discards stale orders after its only change, and a veto retains the exact original queue',()=>{
  for(const allow of [true,false]){
    const {M,s,order,model}=fixture()
    const starts=[],events=[]
    const start=pilot(M,{fallback:v=>{
      starts.push(v)
      let n=0
      return {next:()=>n++?{kind:'end'}:order}
    },notify:t=>events.push(t)},model,()=>allow)
    const d=start(s)
    assert.equal(d.next(s).x,allow?3:4)
    const changed={...s,units:[{...s.units[0],x:3},s.units[1]]}
    assert.equal(d.next(changed).kind,allow?'move':'end')
    assert.equal(starts.length,allow?2:1)
    if(allow)assert.equal(starts[1],changed)
    assert.deepEqual(start({...s,round:8}).next(s),order)
    assert.equal(events.length,+allow)
  }
})
test('offline features use only the recorded first loss',()=>{
  const a={base:{win:false,timeout:false,actions:36,losses:4,rounds:8},x:[1,2],arm:2,
    observed:{attack:0,moved:1,target:1,focus:0,lost:0,hits:1,ranged:1,others:2,chief:0,losses:0}}
  for(const k of ['move','other'])Object.defineProperty(a,k,{get(){throw Error('future')}})
  assert.ok(retryFeatures(a).every(Number.isFinite))
  assert.equal(retry(a,null),2)
  assert.equal(retry(a,'always'),5)
  const head={mean:[0,0,0],trees:[[.8,.7,.02]]}
  assert.equal(retry(a,head),5)
  assert.equal(approve(head,a.x),true)
  assert.equal(retry({...a,base:{win:true}},head),0)
  assert.equal(retry({...a,x:null},head),2)
  assert.equal(retry({...a,arm:0},null),5)
  assert.throws(()=>train([{index:5}],5,0))
})
test('an unused opening cannot create a fictitious extra retry',()=>{
  const rows=[2,3,4].flatMap(players=>Array.from({length:players},(_,seat)=>{
    const base={win:false,timeout:false,hash:'a'},move={win:!seat,timeout:false,hash:'b'}
    return {i:players,players,seat,x:[1],arm:0,base,move,other:base}
  }))
  const prior={live:null,replay:null}
  const r=compare(rows,prior,prior)
  assert.equal(r.summary.attempts,9)
  assert.equal(r.summary.replay.all.arms.old.wins,3)
  assert.equal(r.summary.stalled,true)
})
test('a different guard does not earn credit, and an old win cannot be overwritten by a loss',()=>{
  const edit={action:{id:3},target:{id:1},round:6}
  const record={id:1,round:6,hits:1,ranged:[{guards:[4]}]}
  assert.equal(answer([record],edit).directCover,false)
  record.ranged[0].guards.push(3)
  assert.equal(answer([record],edit).directCover,true)
  const old={result:{win:true,rounds:40,losses:13}}
  assert.equal(improve(old,{win:false}),false)
  assert.equal(improve(old,{...old.result}),false)
  assert.equal(improve(old,{...old.result,rounds:39}),true)
})
