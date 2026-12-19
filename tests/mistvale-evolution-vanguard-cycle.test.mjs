import test from 'node:test'
import assert from 'node:assert/strict'
import {choose,compare,retry,score,learn} from '../scripts/mistvale-evolution-vanguard-cycle.mjs'
import {ready} from '../scripts/mistvale-evolution-vanguard-forward.mjs'

const policy=p=>({forest:{mean:[0,0,0],trees:[[p,0,0]]},caution:0,margin:0})
const win={win:true,timeout:false,hash:'W',rounds:15,losses:3,actions:342}
const loss={...win,win:false,hash:'L'}
const offer={offset:2,round:1,x:[1]}
const timing={round:6,choice:1}
const example=(a,b,c)=>({state:{offer,timing,loss:a},results:[a,b,c]})
test('the new game cannot expose the old timing vote to the replay head',()=>{
  assert.equal(choose(policy(.9),offer),2)
  assert.equal(choose(policy(.9),null),0)
  const unreadable=new Proxy({},{get(){throw Error('peek')}})
  assert.equal(retry(2,loss,offer,unreadable,unreadable),0)
  assert.equal(retry(2,win,offer,unreadable,unreadable),null)
  assert.equal(retry(0,loss,null,null,null),null)
  assert.equal(retry(0,loss,offer,null,null),2)
  assert.equal(retry(0,loss,null,timing,null),1)
})
test('promote a search gain even when changing the live purchase would lose a win',()=>{
  const rows=[example(loss,win,loss),example(win,loss,loss)]
  const old={policy:policy(0),planner:null},trial={policy:policy(1),planner:policy(0)}
  const {outcome,next}=compare(rows,old,trial)
  assert.equal(outcome.policy,false)
  assert.equal(outcome.planner,true)
  assert.equal(outcome.plannerOnly.solved,2)
  assert.equal(outcome.incumbent.attempts,outcome.plannerOnly.attempts)
  assert.equal(next.policy,old.policy)
  assert.equal(next.planner,trial.planner)
})
test('keep the incumbent when a live gain costs previously solvable seats',()=>{
  const old={policy:policy(0),planner:policy(0)},trial={policy:policy(1),planner:null}
  const rows=[example(loss,win,loss),example(loss,win,win)]
  const {outcome}=compare(rows,old,trial)
  assert.equal(outcome.incumbent.solved,2)
  assert.equal(outcome.policyOnly.wins,1)
  assert.equal(outcome.policyOnly.solved,1)
  assert.equal(outcome.stalled,true)
  assert.equal(score(rows,trial.policy,trial.planner).stats.restore,1)
})
test('exclude the timing training maps and all future panels',async()=>{
  for(const index of [0,2,5,6])assert.throws(()=>learn([{index}],5,0))
  await assert.rejects(ready('nonexistent-training-input'),/Missing training input/)
})
