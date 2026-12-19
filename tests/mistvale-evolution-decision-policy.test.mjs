import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {dir as races} from '../scripts/mistvale-evolution-race-data.mjs'
import {dir as states} from '../scripts/mistvale-evolution-decision-data.mjs'
import {dir,frozen,decide} from '../scripts/mistvale-evolution-decision-fit.mjs'
import {vector,direct} from '../scripts/mistvale-evolution-decision-policy.mjs'
import {setup} from '../scripts/mistvale-evolution-horizon-games.mjs'
import {start} from '../scripts/mistvale-evolution-race-engine.mjs'
import {measure} from '../scripts/mistvale-evolution-race-view.mjs'
import {archive} from '../scripts/mistvale-evolution-race-search.mjs'

test('only simultaneous offers compete, neither a later high score nor a result is visible',()=>{
  const fields=['gold'],x={gold:20,wood:0,stone:0,gem:0,metal:0,crystal:0}
  const w=v=>vector(fields,x,{}).map((_,j)=>j?0:v)
  const gate={fields,threshold:.05,arms:['growth','line','hire'],
    weights:{growth:w(.5),line:w(.1),hire:w(.25)}}
  const offer=offset=>({offset,features:{}})
  const row={q:{options:{line:offer(7),hire:offer(7),growth:offer(21)},
    get original(){throw Error('inspected outcome')}},
    states:{7:x,get 21(){throw Error('inspected future')}},get trials(){throw Error('inspected trials')}}
  assert.deepEqual(decide(gate,row),{arm:'hire',value:.25,offset:7})
  row.states={7:x,21:x}
  gate.threshold=.25
  assert.equal(decide(gate,row).arm,'growth')
  gate.threshold=.5
  assert.equal(decide(gate,row).arm,'keep')
})

const skip=!existsSync(join(dir,'summary.json'))&&'Training archive is optional'
function fixture(db,j){
  const task=db.plan.tasks[j],{i,seat}=task
  const row=packed(join(races,'rows',i+'-'+seat+'.json.gz')).data
  row.states=packed(join(states,'states',j+'.json.gz')).data
  return {...db.get(task),row}
}
test('live partial observations equal the charged training replay across interruptions',{skip},t=>{
  const M=runtime(),db=setup(true)
  t.after(installKnownForts(M))
  const {proof,row}=fixture(db,27),arm='reserve'
  const live=start(M,proof,{arm}),sim=archive(row.trials[arm])
  t.after(live.dispose)
  const origin=row.q.options[arm].round
  let paid=0,observed=0
  for(const age of [1,3,6,10,15,21,28,Infinity]){
    const until=origin+age,limit=10000-paid
    let point
    const step=live.advance(limit,({round,offset,view})=>{
      if(round<until)return false
      point={round,offset,x:measure(M,view)}
      observed++
      return true
    })
    const {ended,offset,spent,data}=step
    const response={offset,spent,ended}
    if(point)response.point=point
    if(data)Object.assign(response,{hash:data.hash,win:data.result.winner===row.seat})
    assert.deepEqual(response,sim.advance(limit,until))
    paid+=spent
    if(ended)break
  }
  assert.ok(observed>=2)
  assert.equal(paid,row.trials[arm].result.actions)
})

test('all seven choices and keep reproduce the matched archived game from the opening',{skip},t=>{
  const M=runtime(),db=setup(true),{model:{gate}}=frozen()
  t.after(installKnownForts(M))
  const used=new Set()
  for(const j of [63,10,9,3,46,207,162,27]){
    const {row,proof}=fixture(db,j)
    const choice=decide(gate,row)
    const result=direct(M,proof,gate),first=result.events[0]
    assert.equal(choice.arm,first?.arm??'keep')
    assert.equal(choice.offset,first?.offset)
    assert.equal(choice.value,first?.value)
    assert.equal(result.hash,(row.trials[choice.arm]?.result??row.q.original).hash)
    used.add(choice.arm)
  }
  assert.deepEqual(used,new Set([...gate.arms,'keep']))
})
