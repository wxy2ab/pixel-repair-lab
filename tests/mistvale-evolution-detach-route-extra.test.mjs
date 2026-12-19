import assert from 'node:assert/strict'
import test from 'node:test'
import {remaining,ticket} from '../scripts/mistvale-evolution-detach-route-extra.mjs'
import {difference,clusters,control,range,describe} from '../scripts/mistvale-evolution-detach-route-extra-archive.mjs'
import {describe as effect} from '../scripts/mistvale-evolution-detach-route-extra-effect.mjs'
import {later,describe as windows} from '../scripts/mistvale-evolution-detach-route-extra-windows.mjs'

test('freeze exactly the unsolved seats in order of previous runtime',()=>{
  const pool=[1,2,3].map(i=>({i,seat:1,terrain:'t'+i,score:{win:false}}))
  const rows=pool.map(t=>({...t,score:{win:t.i===1}}))
  const attempts=rows.map(t=>({id:t.i+'/1',terrain:t.terrain,k:'sever',score:{...t.score,actions:10-t.i}}))
  assert.deepEqual(remaining(pool,attempts,rows),[pool[2],pool[1]])
  assert.throws(()=>remaining(pool,attempts.slice(1),rows))
  attempts[1].terrain='different'
  assert.throws(()=>remaining(pool,attempts,rows))
})
test('ticket binds exact route, training task and controller',()=>{
  const db={key:'one',dir:'example'},t={i:1,seat:0},src={proof:{x:1},env:{config:{policy:3}}}
  const ref=ticket(db,t,src,'pressure')
  assert.notEqual(ref.request,ticket(db,t,src,'flank').request)
  assert.notEqual(ref.request,ticket(db,t,{...src,proof:{x:2}},'pressure').request)
  src.env.config.policy++
  assert.notEqual(ref.request,ticket(db,t,src,'pressure').request)
  for(const name of ['../pressure','sustain'])assert.throws(()=>ticket(db,t,src,name))
  assert.deepEqual(range('pressure-40-60',76),{from:40,to:60,k:'pressure'})
  for(const k of ['../pressure-1-2','pressure-2-2','flank-0-77','other-0-2'])assert.throws(()=>range(k,76))
})
test('separate controls that also changed route or post-kill decisions',()=>{
  assert.deepEqual(control({release:null},2,'pressure'),{comparable:true,arm:'sever'})
  assert.deepEqual(control({release:7},3,'pressure'),{comparable:true,arm:'sustain'})
  assert.deepEqual(control({release:7},4,'pressure'),{comparable:false,arm:'sever'})
  assert.equal(control({release:7},3,'flank').comparable,false)
  const results=[true,false].map(comparable=>({id:'x',terrain:'a',focus:null,score:{win:true,actions:3},
    comparable,pivot:{},multiple:1,salvo:2,changed:true,repairs:0,fire:3}))
  const c=describe(results)
  assert.deepEqual([c.n,c.seats,c.rescued,c.singleWins,c.combined],[2,1,1,1,2])
})
const hit=(offset,id,round=2,target=7)=>({stage:'salvo-hit',offset,round,action:{kind:'attack',id,target,attack:0}})
test('a coordinated salvo requires distinct fighters and the same target in one round',()=>{
  const events=[hit(0,1),hit(1,4),hit(2,4),hit(3,7,3),hit(4,4,3,6)]
  const trace=events.map(t=>[1,t.round,t.action])
  assert.equal(clusters({events,trace},1),1)
  assert.equal(clusters({events:events.slice(1),trace},1),0)
  assert.throws(()=>clusters({events,trace},0))
})
test('first divergence must be on our physical seat at the same round and combat stream',()=>{
  const a={terrain:'map',combat:8,events:[],trace:[[0,2,{kind:'end'}],[1,2,{kind:'move'}]]}
  const b=structuredClone(a)
  assert.equal(difference(a,b,1),null)
  b.events.push(hit(1,8));b.trace[1][2]=b.events[0].action
  const p=difference(a,b,1)
  assert.deepEqual([p.round,p.offset,p.stage],[2,1,'salvo-hit'])
  assert.throws(()=>difference(a,{...b,combat:9},1))
  assert.throws(()=>difference(a,b,0))
  b.trace[1][1]=4
  assert.throws(()=>difference(a,b,1))
})
test('exclude already checked turn starts and movement refills from missed decisions',()=>{
  assert.equal(later(undefined,0,3),false)
  assert.equal(later([1,3,{kind:'end'}],0,3),false)
  assert.equal(later([0,2,{kind:'move'}],0,3),false)
  assert.equal(later([0,3,{kind:'move'}],0,3),true)
  for(const item of ['tailwind','elixir'])assert.equal(later([0,3,{kind:'use',item}],0,3),false)
  const rows=[{checked:3,offers:[{different:true,slots:1},{different:false,slots:2}]},{checked:0,offers:[]}]
  assert.deepEqual(windows(rows),{n:2,eligible:1,commands:3,passed:2,seats:1,different:1,combined:0})
})
test('a kill is additional only if the control target was alive through the same turn',()=>{
  const x=(id,first,last,next)=>({id,score:{win:false},
    before:first===null?null:{start:{theirs:first},end:{theirs:last}},
    after:{end:{theirs:next,opponent:2},hits:[{id:5,next:19},{id:7,next}]}})
  const a=effect([x(1,3,0,0),x(2,4,2,0),x(3,5,0,2),x(4,null,0,0),x(5,0,0,0)])
  assert.deepEqual(a.extra,[2]);assert.deepEqual(a.missed,[3])
  assert.deepEqual([a.direct,a.byEnd,a.stillFighting,a.paired,a.alreadyDown,a.noTurn],[4,4,4,3,1,1])
})
