import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {M,dir,qMap,gamma,step,read,round} from '../scripts/mistvale-q-runtime.mjs'
import {qTarget,replay} from '../scripts/mistvale-q-fit.mjs'
await import('../games/mistvale/q-weights.js')

test('Double DQN uses the online legal maximizer and the frozen evaluator, and never bootstraps at a terminal',()=>{
  const s={phi:.15},next={mask:5,phi:-.05}
  const online=[.1,100,.2],frozen=[.55,100,.25]
  assert.equal(qTarget(s,0,next,online,frozen),gamma*.2-.15)
  assert.equal(qTarget(s,1,null,null,null),.85)
  assert.equal(qTarget(s,-1,null,null,null),-1.15)
  assert.equal(qTarget(s,0,next,online,[0,0,10]),gamma-.15)
  assert.throws(()=>M.qArgmax(online,0))
  assert.throws(()=>M.qArgmax([NaN],1))
  assert.throws(()=>M.qForward([1],M.qModel))
})

test('shaping cancels from each trajectory and the alternate action can end a game independently',()=>{
  const episodes=read('train-000.jsonl.gz')
  const {counts,transitions}=replay(episodes)
  assert.ok(counts.every(v=>v>0))
  assert.equal(transitions,episodes.reduce((n,row)=>n+row.path.length*2,0))
  let diverged=false
  for(const {path,won} of episodes){
    let sum=0
    for(const [i,s] of path.entries()){
      const next=path[i+1]
      sum+=gamma**i*(s.result+gamma*(next?.phi??0)-s.phi)
      if(s.result!==s.alternatives[0].result)diverged=true
    }
    assert.ok(Math.abs(sum+path[0].phi-(won?1:-1)*gamma**(path.length-1))<1e-10)
  }
  assert.ok(diverged)
  const bad=structuredClone(episodes[0])
  bad.path[0].alternatives[0].a=bad.path[0].a
  assert.throws(()=>replay([bad]))
})

test('replay exactly reconstructs the played and alternate transitions from the public map seed',()=>{
  const {path,index}=read('train-000.jsonl.gz')[0]
  const s=qMap(index)
  const check=(s,row)=>{
    const o=M.qObserve(s)
    assert.deepEqual(o.x,row.x)
    assert.equal(o.mask,row.mask)
    assert.equal(o.phi,row.phi)
    return o
  }
  for(const row of path){
    const o=check(s,row)
    for(const {a,result,next} of row.alternatives){
      const other=structuredClone(s)
      assert.equal(step(other,o.plans[a],index),result)
      if(!result)check(other,next)
    }
    assert.equal(step(s,o.plans[row.a],index),row.result)
  }
  assert.notEqual(s.phase,'playing')
})

test('board features are public, finite and deterministic, masked plans are excluded',()=>{
  const s=qMap(127),saved=structuredClone(s)
  const baseline=M.qDecision(s)
  assert.deepEqual(s,saved)
  assert.equal(M.qModel.w.length,(M.qModel.n+1)*M.qModel.h+9*(M.qModel.h+1))
  for(const [obj,k] of [[s,'seed'],[s,'rng'],[s.eco,'rng']])
    Object.defineProperty(obj,k,{get(){throw Error('Private RNG')}})
  assert.deepEqual(M.qDecision(s),baseline)
  for(const full of [false,true]){
    const obs=M.qObserve(s,full)
    assert.ok(obs.x.every(Number.isFinite))
    assert.equal(obs.x.length,M.qModel.n)
    assert.ok(obs.mask&1)
    assert.equal(M.qMask(obs.plans),obs.mask)
  }
  assert.equal(M.qMask([{style:'line'},{style:'line'},{style:'spear'}]),5)
  const o=M.qObserve(s)
  o.mask=1
  assert.deepEqual(M.qBest(o).values.slice(1),Array(7).fill(null))
  assert.equal(M.qBest(o).index,0)
  for(const flag of ['fog','quest','puzzles','mission','shifts'])assert.equal(M.qDecision({...saved,[flag]:true}),null)
  assert.equal(M.qDecision({...saved,side:1}),null)
  assert.equal(M.qDecision({...saved,phase:'won'}),null)
})

test('the deployed formation policy reproduces a held-out full game with no training rows in test',()=>{
  const data=name=>JSON.parse(readFileSync(new URL(name+'.json',dir)))
  const {select,test,winner}=data('benchmark')
  const seen=new Set()
  for(const block of [data('initial'),data('refine'),select,test]){
    for(const {base,count} of block.jobs)for(let i=base;i<base+count;i++){
      assert.ok(!seen.has(i))
      seen.add(i)
    }
  }
  assert.ok(select.scores[winner].wins>=Math.max(select.scores.initial.wins,select.scores.refined.wins))
  const {index,model}=read(test.jobs[0].file)[0],s=qMap(index)
  for(const t of model.trace){
    const prediction=M.qDecision(s)
    assert.equal(prediction.index,t.a)
    assert.equal(round(prediction.q),t.q)
    assert.deepEqual(prediction.values.map(q=>q===null?null:round(q)),t.values)
    step(s,prediction.plan,index)
  }
  assert.equal(s.phase,model.won?'won':'lost')
  assert.ok(M.valid(s))
})
