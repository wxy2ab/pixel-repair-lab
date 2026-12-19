import test from 'node:test'
import assert from 'node:assert/strict'
import {reserve,accepts,following} from '../scripts/mistvale-evolution-pressure-hold.mjs'
import {compare,window,stats} from '../scripts/mistvale-evolution-pressure-hold-games.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const live={side:0,round:7,units:[{id:2,side:0,mp:4,hp:20},{id:3,side:0,mp:7,hp:23}]}
const order={id:2,round:7}
const hit={kind:'attack',id:2,target:22,attack:0}
const spell={kind:'skill',id:2,target:23,skill:'fire'}
const step={kind:'move',id:2,x:3,y:4,z:0}
const M={
  preview:(s,id,target,k)=>s===live&&id===2&&target===22&&!k,
  skillTargets:(s,id,k)=>s===live&&id===2&&k==='fire'?[23]:[],
  usable:(s,u,item)=>s===live&&u.mp===0&&item==='elixir'
}

test('the friendly landing is held in the planner only and expires next round',()=>{
  const q=reserve(live,order)
  assert.equal(q.units[0].mp,0)
  assert.equal(q.units[1],live.units[1])
  assert.equal(live.units[0].mp,4)
  assert.equal(reserve(live,{...order,round:6}),live)
  assert.equal(reserve(live,null),live)
  assert.equal(reserve(live,{...order,id:99}),live)
  assert.equal(reserve({...live,side:1},order).units,live.units)
  assert.ok(!accepts(M,live,step,2))
  assert.ok(accepts(M,live,{...step,id:3},2))
})
test('keep a legal attack or skill using original action points',()=>{
  for(const a of [hit,spell]){
    const log={planning:0,released:[]}
    const ctx={fallback:v=>{
      assert.equal(v.units[0].mp,0)
      return {next(s){assert.equal(s.units[0].mp,0);return a}}
    }}
    assert.equal(following(M,ctx,order,live,log).next(),a)
    assert.deepEqual(log,{planning:1,released:[]})
    assert.ok(!accepts(M,live,{...a,target:-1},2))
  }
})
test('illusory elixir demand or invalid continuation hands control back for the entire turn',()=>{
  for(const bad of [step,{kind:'use',item:'elixir',id:2},{kind:'use',item:'tailwind',id:3}]){
    const log={planning:0,released:[]},inputs=[]
    const ctx={fallback:v=>{
      inputs.push(v.units[0].mp)
      return {next:s=>s===live?hit:bad}
    }}
    const plan=following(M,ctx,order,live,log)
    assert.equal(plan.next(),hit)
    assert.equal(plan.next(),hit)
    assert.deepEqual(log.released,[{round:7,action:bad}])
    assert.deepEqual(inputs,[0,4])
  }
})
test('compare up to the next owner turn, including lower seats in the next global round',()=>{
  const turn=[[0,7,hit],[1,7,step],[1,7,hit],[1,7,{kind:'end'}],[2,7,hit],[0,8,hit]]
  const continuation=[...turn,[1,8,hit]]
  const events=[{round:7,offset:1,action:step}]
  const pack=trace=>({combat:7,terrain:'terrain',trace,events,hash:traceHash(trace)})
  const base=pack(continuation)
  assert.deepEqual(window(continuation,events[0],1),turn)
  assert.equal(compare(base,pack(turn),1).first,null)
  const changed=compare(base,pack(turn.with(2,[1,7,spell])),1)
  assert.equal(changed.first,2)
  assert.ok(changed.own)
  assert.throws(()=>compare(base,pack(turn.with(0,[0,7,spell])),1))
  assert.throws(()=>compare(base,pack(turn.with(1,[1,7,spell])),1))
  assert.throws(()=>compare(base,pack(continuation),1))
  assert.throws(()=>compare(base,{...pack(turn),hash:'incorrect'},1))
})
test('multiple moves or attacks count separately from affected games',()=>{
  const before={moved:2,attack:3,target:1,focus:1,lost:1,hits:2,ranged:0,others:1,chief:0,losses:1,reply:4}
  const after={...before,moved:0,attack:0,focus:0,lost:0,hits:1,losses:2}
  const result=stats([{event:{offset:2},evidence:{first:3,own:true,unchanged:false},
    log:{planning:4,released:[]},before,after}])
  assert.deepEqual([result.before.relocated,result.before.moved,result.before.output,result.before.attack],[1,2,1,3])
  assert.deepEqual([result.saved,result.moreLosses,result.changedOwn],[1,1,1])
})
