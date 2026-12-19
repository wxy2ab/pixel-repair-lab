import assert from 'node:assert/strict'
import test from 'node:test'
import {basename} from 'node:path'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {checkRotation,directory,evaluate,inspect} from '../scripts/mistvale-evolution-horizon-eval.mjs'

const task={i:180,players:2,seat:1},terrain='f'.repeat(64)
const gate={version:4,tree:{feature:'bow',threshold:2,low:{arm:'keep'},high:{arm:'line'}}}
const recruit=type=>({kind:'recruit',x:2,y:5,type})
function data(trace,events=[],winner=0){
  const result={winner,reason:'expedition',rounds:trace.at(-1)[1],losses:[0,1],
    commands:[0,1].map(k=>trace.filter(a=>a[0]===k).length)}
  return {trace,events,terrain,combat:101,hash:traceHash(trace),result}
}
function fixture(round=6){
  const trace=[[0,1,{kind:'move',id:3,x:6,y:5}],[0,1,{kind:'end'}],
    [1,1,{kind:'economy',op:'build',type:'hall'}],[1,1,{kind:'end'}],
    [0,2,{kind:'end'}],[1,2,recruit('archer')],[1,2,{kind:'end'}],
    [0,round,{kind:'end'}],[1,round,recruit('rider')]]
  const base=data(trace)
  const events=[{kind:'plan',arm:'line',round:1,offset:2,x:{bow:3},original:trace[2][2]},
    {kind:'edit',arm:'line',round:2,offset:5,original:trace[5][2],action:recruit('mage')},
    {kind:'edit',arm:'line',round,offset:8,original:recruit('mage'),action:recruit('infantry')}]
  const changed=structuredClone(trace)
  changed[5][2]=events[1].action
  changed[8][2]=events[2].action
  return {base,run:data(changed,events,1)}
}

test('fixed model validates a first edit and an independent later decision on its new path',()=>{
  const {base,run}=fixture()
  const {arm,changes,first,horizon}=inspect(gate,task,run,base)
  assert.equal(arm,'line')
  assert.equal(first,2)
  assert.deepEqual(changes.map(t=>[t.offset,t.round]),[[5,2],[8,6]])
  assert.equal(horizon.win,true)
  assert.equal(horizon.losses,1)
  // A plan can also commit on the purchase that it immediately replaces.
  run.events[0]={...run.events[0],offset:5,round:2,original:recruit('archer')}
  assert.equal(inspect(gate,task,run,base).first,5)
  run.events[0].x.bow=2
  assert.throws(()=>inspect(gate,task,run,base),/Frozen policy decision/)
})

test('no plan, a keep plan and a plan without an opportunity all require an untouched control',()=>{
  for(const scenario of ['none','keep','line']){
    const {base,run}=fixture()
    const events=scenario==='none'?[]:[{...run.events[0],arm:scenario,x:{bow:scenario==='keep'?2:3}}]
    const same=data(structuredClone(base.trace),events)
    assert.equal(inspect(gate,task,same,base).changes.length,0)
    same.result.losses[0]++
    assert.throws(()=>inspect(gate,task,same,base),/Unedited result/)
    same.result.losses[0]--
    same.trace[0][2].x++
    same.hash=traceHash(same.trace)
    assert.throws(()=>inspect(gate,task,same,base),/Unedited trajectory/)
  }
})

test('reject wrong worlds, altered opponent prefixes, stale command hashes and relabeled edits',()=>{
  for(const alter of [
    (b,r)=>{r.terrain='a'.repeat(64)},
    (b,r)=>{r.combat++},
    (b,r)=>{r.trace[0][2].x++;r.hash=traceHash(r.trace)},
    b=>{b.trace[0][2].x++},
    (b,r)=>{r.hash=b.hash},
    (b,r)=>{r.result.commands[0]++},
    (b,r)=>{r.events[1].original=recruit('infantry')},
    (b,r)=>{r.events[2].action=recruit('archer')},
    (b,r)=>{r.events[2].arm='support'},
    (b,r)=>{r.events[2].round=2},
    (b,r)=>{r.events.push(r.events[2],r.events[2])}
  ]){
    const {base,run}=fixture()
    alter(base,run)
    assert.throws(()=>inspect(gate,task,run,base))
  }
  const {base,run}=fixture(7)
  assert.throws(()=>inspect(gate,task,run,base),/Invalid horizon edit/)
})

test('distinct terrain, player count and complete physical rotation are mandatory',()=>{
  const rows=[2,3,4].flatMap(players=>Array.from({length:players},(_,seat)=>({
    id:'dev-'+players,players,seat,terrain:String(players).repeat(64)
  })))
  assert.equal(checkRotation(rows,[terrain]),3)
  assert.throws(()=>checkRotation(rows,[rows[0].terrain]),/Training terrain/)
  assert.throws(()=>checkRotation(rows.slice(1),[]),/Incomplete rotation/)
  assert.throws(()=>checkRotation([...rows,rows[0]],[]),/Duplicate physical seat/)
  const alias=rows.map(t=>t.players===4?{...t,terrain:rows[0].terrain}:t)
  assert.throws(()=>checkRotation(alias,[]),/Terrain appeared/)
})

test('invalid CLI parameters fail before waiting or dispatching any games',async()=>{
  assert.equal(basename(directory()),'dev-5-6')
  assert.notEqual(directory(12,5,2),directory(12,6,2))
  for(const invalid of [{n:25},{index:0},{count:0},{index:16383,count:2},{threads:17},{threads:0}])
    await assert.rejects(evaluate({...invalid,follow:true}),/Invalid/)
})
