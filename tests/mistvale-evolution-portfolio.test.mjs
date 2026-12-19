import assert from 'node:assert/strict'
import test from 'node:test'
import {replaySchedule,tally,selectSchedule} from '../scripts/mistvale-evolution-portfolio.mjs'
import {locate} from '../scripts/mistvale-evolution-combinations.mjs'

const trial=(choice,cost,win=false)=>({edits:[{at:1,choice,kind:'strategy'}],
  after:{hash:'hash-'+choice,win},cost:{actions:cost},eligible:true})
const pair=(b,g)=>({i:42,work:{root:10},beam:{trials:b},greedy:{trials:g}})
test('Two deterministic queues share one action allowance, including rejected trials',()=>{
  const data=pair([trial(1,8),trial(2,5,true)],[trial(3,8,true)])
  const over=replaySchedule(data,'BG')
  assert.deepEqual([over.spent,over.over,over.win],[16,true,false])
  assert.equal(replaySchedule(data,'BB').win,true)
  assert.equal(replaySchedule(data,'GB').trace.length,1)
  assert.equal(replaySchedule(data,'GB').win,true)
  data.greedy.trials[0].cost.actions=7
  assert.equal(replaySchedule(data,'BG').win,true)
  data.greedy.trials[0].eligible=false
  assert.equal(replaySchedule(data,'BG').win,false)
})
test('An identical intervention is reused without inspecting a subsequent result',()=>{
  const data=pair([trial(1,7),trial(3,8)],[trial(1,7),trial(2,8,true)])
  const result=replaySchedule(data,'BG')
  assert.equal(result.hits,1)
  assert.equal(result.spent,15)
  assert.equal(result.win,true)
  assert.deepEqual(result.trace.map(t=>t.index),[0,1])
  data.greedy.trials[0].after.hash='corrupt'
  assert.throws(()=>replaySchedule(data,'BG'))
})
test('Exhaustion falls back to the other queue and a short plan is fit on complete games',()=>{
  const data=pair([trial(1,2)],[trial(2,10,true)])
  assert.equal(tally([data],'BB').wins,1)
  assert.equal(tally([data],'BG').spent,12)
  assert.equal(selectSchedule([data],2).spent,10)
  assert.throws(()=>selectSchedule([],2))
  assert.throws(()=>replaySchedule(data,'BS'))
})
test('Ablation only accepts a unique decision with matching timing, action and target',()=>{
  const a={name:'buff',action:{kind:'skill',target:4}}
  const nodes=[{kind:'opening',round:5,natural:0,options:[{name:'direct'},a]}]
  const p={kind:'opening',round:5,a}
  assert.equal(locate(nodes,p).status,'available')
  assert.equal(locate(nodes,{...p,round:6}).status,'unavailable')
  assert.equal(locate(nodes,{...p,a:{...a,action:{...a.action,target:9}}}).status,'unavailable')
  assert.equal(locate([...nodes,...nodes],p).status,'ambiguous')
  nodes[0].natural=1
  assert.equal(locate(nodes,p).status,'already-natural')
})
