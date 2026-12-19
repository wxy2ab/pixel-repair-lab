import {test} from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {compare,summarize} from '../scripts/mistvale-evolution-toll-eval-trial.mjs'
import {accuracy,details,prefix} from '../scripts/mistvale-evolution-toll-eval-review.mjs'

const end={kind:'end'},forecast={danger:.65,victory:.4}
const move={kind:'move',id:17,x:7,y:8,z:0}
const step={reason:'move',action:move},change={roles:1,intent:0,partners:0,redirect:false}
function fixture(){
  const trace=[[0,3,end],[1,3,{kind:'recruit',type:'miner'}],[1,3,end],[0,4,end]]
  const base={orders:[[],[]],observations:[],data:{trace,terrain:'map',hash:digest(trace),combat:19,
    result:{winner:0},repairs:[]}}
  const trial=structuredClone(base)
  trial.observations.push({offset:1,value:{round:3,forecast,change}})
  trial.observations.push({offset:2,value:{round:3,step}})
  trial.orders[1].push({stage:'command/toll',offset:2,round:3,...step})
  trial.data.trace.splice(2,0,[1,3,move])
  trial.data.hash=digest(trial.data.trace)
  return {base,trial}
}
test('An unchanged seat needs an identical real trace, result and orders',()=>{
  const {base}=fixture()
  const after=structuredClone(base)
  after.observations.push({offset:1,value:{round:3,forecast,change}})
  assert.deepEqual(compare(base,after,1),{windows:1,extra:[],first:null})
  for(const f of [q=>q.data.result.winner++,q=>q.data.trace.pop(),q=>q.data.combat++,
    q=>q.orders[0].push({stage:'other'}),q=>q.data.repairs.push({offset:1})]){
    const t=structuredClone(after)
    f(t)
    assert.throws(()=>compare(base,t,1))
  }
})
test('First inserted order replaces own end, follows an identical prefix and agrees with the record',()=>{
  const {base,trial}=fixture()
  const value=compare(base,trial,1)
  assert.deepEqual(value.first,{round:3,offset:2,...step,forecast,prefix:digest(base.data.trace.slice(0,2))})
  for(const f of [
    (b,t)=>t.data.trace[0][2].kind='move',
    b=>b.data.trace[2][2].kind='attack',
    (b,t)=>t.observations.pop(),
    (b,t)=>t.observations[0].value.forecast.danger=2,
    (b,t)=>t.observations[1].offset++,
    (b,t)=>t.orders[1].push(t.orders[1][0]),
    (b,t)=>t.observations.push(t.observations[1]),
    (b,t)=>t.orders[0].push({offset:0,stage:'prior'}),
    (b,t)=>t.data.repairs.push({offset:1})
  ]){
    const b=structuredClone(base),t=structuredClone(trial)
    f(b,t)
    assert.throws(()=>compare(b,t,1))
  }
})
test('Independent forecast proof ends at the first actual substitution',()=>{
  const {trial}=fixture(),first={offset:2,round:3,step}
  const frames=[{offset:1,round:3,forecast,change},{offset:4,round:4,forecast,change}]
  assert.equal(prefix(frames,first,trial.observations),1)
  assert.throws(()=>prefix(frames,null,trial.observations))
  assert.throws(()=>prefix(frames,{...first,offset:3},trial.observations))
  const altered=structuredClone(frames)
  altered[0].forecast.victory++
  assert.throws(()=>prefix(altered,first,trial.observations))
})
test('Exclude missing end windows and keep paired changes separate from forecast accuracy',()=>{
  const data=accuracy([{outcome:null},{forecast:{danger:1,victory:0},outcome:{targeted:true},direct:false,win:false},
    {forecast:{danger:0,victory:1},outcome:{targeted:false},direct:true,win:true}])
  assert.equal(data.labeled,2)
  assert.equal(data.dangerBrier,0)
  assert.equal(data.forecast.hits,1)
  assert.equal(data.direct.hits,0)
  const base={win:false,hash:'A',timeout:false},toll={win:true,hash:'B',timeout:false}
  const t={matched:1,frames:[],changes:[{},change],actions:[[3,'move']],results:{base,toll},
    step:{reason:'move',before:{attacks:[{}]},after:{attacks:[]}}}
  const d=details([t,{...t,step:{...t.step,after:null}}])
  assert.equal(d.changed.roles,2)
  assert.equal(d.first.both,1)
  assert.equal(d.first.removed,1)
  assert.equal(d.first.gained,2)
})
test('The paired denominator includes every seat, even when the driver does nothing',()=>{
  const lose={hash:'control',win:false,timeout:false}
  const win={hash:'trial',win:true,timeout:false}
  const row={players:2,i:0,seat:0,first:null,repairs:[0,0],results:{base:lose,toll:lose}}
  assert.throws(()=>summarize([row]))
  const pair=summarize([row,{...row,seat:1,first:{},results:{base:lose,toll:win}}])
  assert.equal(pair.play.all.games,2)
  assert.equal(pair.play.all.pairs.tollVsBase.deltaPP,50)
})
