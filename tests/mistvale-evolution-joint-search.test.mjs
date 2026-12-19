import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {select,utility,recompute,validateChild,context} from '../scripts/mistvale-evolution-joint-search.mjs'
import {simulator} from '../scripts/mistvale-evolution-joint-sim.mjs'
import {order} from '../scripts/mistvale-evolution-joint-policy.mjs'
import {comparisons,partition,learn} from '../scripts/mistvale-evolution-joint-fit.mjs'
import {ranking,features,decision} from '../scripts/mistvale-evolution-joint-brain.mjs'
import {unpack,tasks,loadModel,range,validateTree} from '../scripts/mistvale-evolution-joint-games.mjs'
import {ablations} from '../scripts/mistvale-evolution-joint-check.mjs'

test('early and attrition windows do not repeat the same start',()=>{
  const r={markers:{first:{clock:12},fall:{clock:20}},heavy:11}
  assert.equal(range(r,'approach'),10)
  assert.equal(range(r,'attrition'),17)
  const early={markers:{first:{clock:1},fall:{clock:1}}}
  assert.equal(range(early,'approach'),1)
  assert.equal(range(early,'attrition'),null)
  assert.throws(()=>range(r,'unknown'))
})
test('keep different first edits before a second variation of a strong prefix',()=>{
  const rows=[{id:0,score:87,first:0},{id:1,score:82,first:0},{id:2,score:76,first:2}]
  assert.deepEqual(select(rows,2),[rows[0],rows[2]])
  assert.deepEqual(select(rows,3),[rows[0],rows[2],rows[1]])
})
test('finish > board > elimination and the score accounts for both signs',()=>{
  const r={winner:null,rounds:3,hp:[48,48],losses:[1,1],lordHP:[18,18],
    city:[{buildings:2,project:3},{buildings:2,project:3}],outAt:[null,null],survivors:[2,2]}
  const board={offense:12,danger:8,chiefRisk:3,chiefHit:1}
  const good=utility(r,0,true,{...board,chiefRisk:0})
  const bad=utility(r,0,true,board)
  assert.ok(good>0&&bad<0)
  assert.ok(utility({...r,winner:0},0,true,null)>good)
  assert.ok(utility({...r,outAt:[3,null]},0,true,null)<bad)
  assert.ok(utility({...r,winner:1},0,true,null)<bad)
})
test('the masked hold queue cannot spend an unusable elixir',()=>{
  const live={units:[{id:8,mp:6}]}
  let called=0
  const ctx={fallback:v=>{
    assert.equal(v,live)
    called++
    return {next:()=>({kind:'end'})}
  }}
  const M={usable:(v,u,item)=>{assert.equal(u,live.units[0]);assert.equal(item,'elixir');return false}}
  const mock=()=>()=>({next:()=>({kind:'use',id:8,item:'elixir'})})
  const driver=order(M,live,ctx,null,'wall',null,mock)
  assert.equal(driver.next().kind,'end')
  assert.equal(driver.next().kind,'end')
  assert.equal(called,1)
})
test('a rejected suggestion cannot consume a fallback order',()=>{
  const live={}
  let calls=0
  const ctx={memory:{},fallback:v=>{
    calls++
    assert.equal(v,live)
    return {next:()=>({kind:'end'})}
  }}
  const d=decision({},live,ctx,null,{forecast:{zones:[]}},[{mode:'zone1'},{mode:'zone0'}],
    ()=>assert.fail('no formation is available'))
  assert.equal(d.next().kind,'end')
  assert.equal(calls,1)
})
test('menu labels include unavailable and duplicate moves without inventing replies',()=>{
  const x={time:7,players:3,fog:1,city:1,leaders:0,gold:60,army:6,foes:3,pressure:0,
    nearby:1,chief:21,shields:1,ranged:2,swift:1,chance:.65,step:2,quality:.8}
  const graph={edges:[{id:0,mode:'base',parent:-1,score:80},{id:1,mode:'focus',parent:-1,score:108},
    {id:2,mode:'wall',parent:-1,score:-76}],menus:[{parent:-1,depth:1,x,arm:[
      {mode:'base',id:0},{mode:'focus',id:1},{mode:'wing',duplicate:0},{mode:'wall',id:2},
      {mode:'zone1',duplicate:2}]}]}
  const rows=Array.from({length:8},(_,i)=>comparisons('map'+i,graph)).flat()
  const get=k=>rows[0].options.find(t=>t.mode===k)
  assert.ok(get('focus').delta>0&&get('wall').delta<0)
  assert.equal(get('zone1').delta,get('wall').delta)
  assert.deepEqual(get('wing').sample.y,[.5,0,0])
  assert.deepEqual(get('zone2').sample.y,[.5,0,0])
  for(const {train,test} of partition([...rows,...rows])){
    assert.equal(test.length,4)
    assert.ok(train.every(t=>test.every(u=>u.key!==t.key)))
  }
  const copy={...x,map:'hidden',winner:1,combat:7812}
  assert.deepEqual(features(x,'wing'),features(copy,'wing'))
  const brain=learn(rows)
  assert.deepEqual(ranking(x,brain),ranking(copy,brain))
})
test('ablation excludes only one non-default round',()=>{
  const p=['base','wing','base','focus','base']
  const arms=ablations(p)
  assert.deepEqual(Object.keys(arms),['base','omit1','omit3','full'])
  assert.deepEqual(arms.omit1,['base','base','base','focus','base'])
  assert.equal(arms.full,p)
})
test('the real checkpoint restores every seat and the prefix, including after pruning',()=>{
  const job=tasks().jobs.find(t=>t.record.id==='1-94')
  const M=runtime(),clear=installKnownForts(M)
  const env=simulator(M,job.record)
  const {model}=loadModel()
  try{
    const a=env.seek(job.round),hash=digest(a)
    const first=env.cycle(a)
    assert.ok(validateChild(a,first,env.seat,'base').commands>=1)
    const before=env.counters.skips
    assert.equal(env.cycle(a,(v,ctx)=>{
      ctx.memory.extra=7
      return ctx.fallback(v)
    },true),null)
    assert.equal(env.counters.skips,before+1)
    assert.deepEqual(env.cycle(a),first)
    assert.equal(digest(a),hash)
    const control=env.finish(first)
    assert.equal(control.hash,job.record.base.hash)
    assert.deepEqual(control.result,job.record.base.result)
    env.restore(a)
    const view=env.view()
    assert.equal(view.config.seed,0)
    const {x}=context(M,view,a.history,model)
    assert.ok(features(x,'focus').every(Number.isFinite))
  }finally{env.dispose();clear()}
  if(existsSync(job.file)){
    const {value}=unpack(job),winner=value.results.find(r=>r.result.win)
    assert.ok(winner)
    const clear=installKnownForts(M)
    try{
      assert.deepEqual(recompute(M,job.record,model,null,job.round,winner.script),winner.data)
    }finally{clear()}
    const broken=structuredClone(value.graph)
    broken.edges[0].depth=3
    assert.throws(()=>validateTree(broken))
  }
})
