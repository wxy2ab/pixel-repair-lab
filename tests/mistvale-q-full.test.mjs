import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
// Select the same simulator and archive as the --full workers.
process.argv.push('--full')
const {M,qMap,step,read,dir,round}=await import('../scripts/mistvale-q-runtime.mjs')
for(const name of ['q-policy','q-weights','q-full-weights'])await import('../games/mistvale/'+name+'.js')

test('full-game macro choices use the real economy and continue on refreshed browser states',()=>{
  const s=qMap(4000)
  const o=M.qObserve(s,true)
  assert.ok(M.qFullModel.full)
  assert.deepEqual(M.qBest(o),M.qDecision(s))
  assert.throws(()=>M.qBest(o,M.qModel))
  const original=structuredClone(s)
  const {index,values,next}=M.qTurn(s)
  assert.deepEqual(s,original)
  assert.ok(values.every(q=>q===null||Number.isFinite(q)&&Math.abs(q)<=1))
  assert.ok(o.mask&(1<<index))
  let live=structuredClone(s)
  const applied=[]
  for(let action=next(live);action;action=next(live)){
    live=structuredClone(live)
    assert.ok(M.act(live,action))
    applied.push(action)
    assert.ok(applied.length<150)
  }
  const expected=[]
  step(original,o.plans[index],4000,expected)
  assert.deepEqual(applied,expected.slice(0,applied.length))
  assert.ok(live.side!==0||live.round!==s.round||live.phase!=='playing')
  assert.ok(M.valid(live))
})

test('an unmodified balanced full turn exactly matches ordinary autoplay',()=>{
  const index=4012,s=qMap(index),copy=structuredClone(s)
  const plan=M.qPlans(s,true)[0]
  const predicted=[],actual=[]
  step(s,plan,index,predicted)
  step(copy,(board,record)=>{
    const start=board.round
    while(board.phase==='playing'&&board.side===0&&board.round===start){
      const cmd=M.ai(board,{style:'balanced',focus:0,heroMode:'assist'})
      assert.ok(M.act(board,cmd))
      record.push(cmd)
    }
  },index,actual)
  assert.deepEqual(predicted,actual)
  assert.deepEqual(s,copy)
})

test('published full model replays an independent game with bounded estimates',()=>{
  const results=JSON.parse(readFileSync(new URL('benchmark.json',dir)))
  const {index,model}=read(results.test.jobs[0].file)[0]
  const s=qMap(index)
  for(const [i,t] of model.trace.entries()){
    assert.equal(s.round,i+1)
    const choice=M.qDecision(s)
    assert.equal(choice.index,t.a)
    assert.equal(round(choice.q),t.q)
    assert.ok(choice.values.every(q=>q===null||Math.abs(q)<=1))
    assert.deepEqual(choice.values.map(q=>q===null?null:round(q)),t.values)
    step(s,choice.plan,index)
  }
  assert.equal(s.phase,model.won?'won':'lost')
  assert.ok(M.valid(s))
})
