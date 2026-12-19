import assert from 'node:assert/strict'
import test from 'node:test'
import {next,cycle} from '../scripts/mistvale-evolution-relay-cycle.mjs'
import {selectWins} from '../scripts/mistvale-evolution-relay-check.mjs'
import {select,train,example,at} from '../scripts/mistvale-evolution-relay-focus.mjs'
import {arms,elect} from '../scripts/mistvale-evolution-relay-policy.mjs'
import {assignments} from '../scripts/mistvale-evolution-relay-driver.mjs'

test('Use each committed training plan to enumerate its assigned program files',()=>{
  assert.deepEqual(assignments({plans:[{},{}]}),['0','1'])
  assert.deepEqual(assignments({plans:[{}],experiment:{patch:{}}}),['0','experiment'])
  assert.deepEqual(assignments({plans:[],experiment:{}}),['experiment'])
  assert.throws(()=>assignments({}))
})

const state=(group,step,remaining=6)=>({group,step,remaining,confirmed:!!step,active:false})
test('Schedule every unresolved group, including those without a first win',async()=>{
  const active={...state('6',1),active:true}
  const done=state('7',3,0)
  const list=[active,done,state('8',3),state('45',2)]
  assert.deepEqual(next(list,5),{group:'45',until:3})
  assert.deepEqual(next([...list,state('123',0,null)],4),{group:'123',until:1})
  assert.equal(next(list,2),undefined)
  await assert.rejects(cycle({groups:'dev',status:true}))
  await assert.rejects(cycle({groups:'8,8',status:true}))
})
test('Confirm even the final round, before moving on to a later group',()=>{
  const unfinished={...state('8',6,0),confirmed:false}
  assert.deepEqual(next([state('6',0),unfinished],6),{group:'8',until:6})
  assert.equal(next([{...unfinished,confirmed:true}],6),undefined)
})
test('Replays include only the first win and strict improvements over it',()=>{
  const records=[false,true,false,true,true,true].map((win,j)=>({
    win,stream:0,link:String(j),rounds:[2,20,3,21,20,19][j],losses:7-j,actions:200,
    program:{base:'base'}
  }))
  assert.deepEqual(selectWins({rows:[[],records]}).map(r=>[r.i,r.link]),[[1,'1'],[1,'4'],[1,'5']])
  assert.throws(()=>selectWins({rows:[[{...records[1],stream:2}]]}))
})

const config={size:3,sides:3,fog:'all',mode:'war',victory:'leaders'}
const ballots=Object.fromEntries(arms.map((name,i)=>[name,i]))
const path=[['line','axis'],['opening','draft'],['pressure','axis'],['opening','axis']]
function trial(program,win){
  const events=path.map(([mode,role])=>{
    const e={mode,role,ballots}
    return {...e,choice:elect(program,e)}
  })
  const hash=events.map(e=>e.choice).join('')
  return {program,win,hash,events,rounds:9,losses:2,actions:20,share:.5,alive:true,timeout:false}
}
test('Credit only changed cells of a combination, including phase and role interactions',()=>{
  const program={base:'base','line.axis':'flank','opening.draft':'spearhead','pressure.town':'bastion'}
  const t=trial(program,true),u=trial({base:'base'},false)
  const model=train([{config,row:[t,u,t]}])
  assert.equal(at(program,'opening.axis'),'base')
  assert.equal(at(program,'line.axis'),'flank')
  assert.deepEqual(Object.keys(model.table).sort(),['line.axis=flank','opening.draft=spearhead'])
  assert.equal(model.table['line.axis=flank'].games,1)
  assert.equal(model.table['line.axis=flank'].wins,.5)
  assert.deepEqual(select([],model,config,1,0).program,example)
  const r=select([t,u],model,config,3,2)
  assert.ok(r.flips>0)
  assert.equal(r.source,'refine')
  assert.doesNotThrow(()=>select([u],model,config,4,1))
})
test('Do not simulate when all experts issue the same commands on a terminal history',()=>{
  const t=trial({base:'base'},false)
  for(const e of t.events)e.ballots=Object.fromEntries(arms.map(a=>[a,0]))
  const p=select([t],train([{config,row:[t]}]),config,2,0)
  assert.equal(p.program,undefined)
})
