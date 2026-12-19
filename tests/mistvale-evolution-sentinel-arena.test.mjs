import assert from 'node:assert/strict'
import test from 'node:test'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {indices,setup} from '../scripts/mistvale-evolution-sentinel-arena-control.mjs'
import {walk,pair,route,totals} from '../scripts/mistvale-evolution-sentinel-arena-replay.mjs'

test('development 29 and 30 have complete seats and the identical frozen opponent',()=>{
  assert.deepEqual(indices,[29,30])
  for(const index of [28,31])assert.throws(()=>setup(index,true))
  const games=indices.map(i=>setup(i,true))
  const hashes=new Set(),seeds=new Set()
  for(const env of games){
    assert.equal(env.config.opponent,env.config.control)
    assert.equal(env.config.split,'dev')
    assert.equal(env.jobs.length,108)
    assert.equal(env.maps.length,36)
    for(const t of env.maps){
      const {row}=env.input.load(t.task)
      assert.equal(row.rival,'shared')
      assert.ok(row.config.seed>=0x80000000&&row.config.seed<0xc0000000)
      hashes.add(row.terrain)
      seeds.add(row.config.seed)
    }
  }
  assert.equal(games[0].config.control,games[1].config.control)
  assert.equal(hashes.size,72)
  assert.equal(seeds.size,72)
})

const end={kind:'end'},action={kind:'move',id:1,x:2,y:3,z:0}
function replay(){
  const lord={id:1,side:0,type:'leader',hp:3}
  const g={side:0,s:{phase:'playing',units:[lord],round:1},remnantTurns:[0,0],
    view(){return {config:{seed:123},units:this.s.units}},
    act(a){
      if(a.kind==='attack')this.s.units=[]
      else if(this.side===0){this.side=1;this.s.units=[lord]}
      else this.s.phase='won'
    },
    result(){return {commands:[2,1],remnantTurns:this.remnantTurns}}}
  const base={trace:[[0,1,{kind:'attack'}],[0,1,end],[1,1,end]],result:{commands:[2,1],remnantTurns:[1,0]}}
  const M={wildUnits:v=>assert.equal(v.config.seed,0),moves:()=>[action]}
  return {g,M,base}
}
test('a mid-turn remnant cannot trigger, and terminal commands must agree',()=>{
  let calls=0
  const {M,g,base}=replay()
  const seats=walk(M,g,base,v=>{
    ++calls
    assert.equal(v.config.seed,0)
    return {action,x:[1]}
  })
  assert.equal(calls,1)
  assert.deepEqual(seats[0],{checked:[],remnant:[1],offer:null})
  assert.equal(seats[1].offer.offset,2)
  for(const mutate of [b=>b.trace.push([1,1,end]),b=>b.trace.pop(),b=>b.trace[0][1]++,b=>b.result.remnantTurns[0]--]){
    const {M,g,base}=replay()
    mutate(base)
    assert.throws(()=>walk(M,g,base,()=>null),assert.AssertionError)
  }
})
test('audit schedule is fixed by block, order and eligibility, never by winner',()=>{
  const items=[[29,2,true],[29,2,false],[29,2,false],[29,3,false],[30,2,false]]
    .map(([index,players,offer])=>({index,task:{players},observation:{offer}}))
  assert.deepEqual(route(items),['changed','audit','reused','audit','audit'])
})
function example(){
  const proof={row:{split:'dev',rival:'shared',i:1044,config:{races:[0,1]},seat:1,terrain:'a'}}
  const base={events:[],combat:3,terrain:'a',trace:[[0,1,end],[1,1,end]],
    result:{commands:[1,1],winner:0,losses:[0,1],reason:'eliminate',rounds:1}}
  base.hash=traceHash(base.trace)
  const trial=structuredClone(base)
  const observation={checked:[1],remnant:[],offer:{action,round:1,offset:1,original:end,x:[3,5]}}
  trial.trace.splice(1,0,[1,1,action])
  trial.events.push({...observation.offer,opening:true,stage:'sentinel'})
  trial.hash=traceHash(trial.trace)
  trial.result.commands[1]++
  return {proof,base,trial,observation}
}
test('changed, audited and reused paths require their own proof',()=>{
  const {proof,base,trial,observation}=example()
  const empty={...observation,offer:null}
  assert.ok(pair(proof,base,observation,'changed',trial).change.ended)
  assert.equal(pair(proof,base,empty,'audit',structuredClone(base)).change,null)
  assert.equal(pair(proof,base,empty,'reused',null).change,null)
  assert.throws(()=>pair(proof,base,empty,'audit',null))
  assert.throws(()=>pair(proof,base,{...empty,checked:[]},'reused',null))
  assert.throws(()=>pair(proof,base,observation,'reused',null))
  for(const alter of [t=>t.trace[0][2].kind='skill',t=>t.trace[2][2].kind='attack',
    t=>t.events[0].x[0]++,t=>t.combat++,t=>t.events[0].opening=false]){
    const x=structuredClone(trial)
    alter(x)
    x.hash=traceHash(x.trace)
    assert.throws(()=>pair(proof,base,observation,'changed',x),assert.AssertionError)
  }
})
test('whole maps are clustered even when several seats reuse one physical game',()=>{
  const rows=[]
  for(let i=1044;i<1116;i++)for(let seat=0;seat<2+i%3;seat++){
    const shared={win:seat===0,timeout:false,hash:'a'+i}
    const change=i===1044&&seat===1?{offset:1}:null
    rows.push({i,seat,players:2+i%3,index:Math.floor(i/36),terrain:'t'+i,combat:i,
      controlLink:i,scan:i,checked:1,remnant:0,mode:change?'changed':'reused',change,link:change?'b':null,
      results:{shared,sentinel:change?{win:true,timeout:false,hash:'x'}:shared}})
  }
  const summary=totals(rows)
  assert.deepEqual([summary.controls,summary.seats,summary.reused,summary.changed],[72,216,215,1])
  assert.equal(summary.result.all.pairs.sentinelVsShared.net,1)
  assert.throws(()=>totals(rows.slice(1)))
})
