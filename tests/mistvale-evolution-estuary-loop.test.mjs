import test from 'node:test'
import assert from 'node:assert/strict'
import {distill,context,plan,probe} from '../scripts/mistvale-evolution-estuary-probe.mjs'
import {adapt,exercise,backtest} from '../scripts/mistvale-evolution-estuary-loop.mjs'
import {available} from '../scripts/mistvale-evolution-estuary-learn.mjs'

const q={players:3,fog:'all',size:3,mode:'war',richness:2}
const result=(hash,win=false,rounds=12)=>({hash,win,rounds,timeout:false,losses:2,actions:42})
function make(i){
  const b=result('b'+i)
  const results={base:b}
  for(const k of available(q.fog))results[k]=b
  if(i%3===0)results.anchor=result('win'+i,true)
  if(i%3===1)results.bank=result('win'+i,true)
  if(i%3===2){
    results.anchor=result('fast'+i,false,7)
    results.wing=result('win'+i,true)
  }
  return {i,index:i,seat:0,...q,results}
}
const past=Array.from({length:90},(_,j)=>make(j))

test('response plan uses the observed branch, pays for both calls and hides map identity',()=>{
  const model=distill(past),b=result('current')
  assert.ok(!JSON.stringify(model).includes('fast'))
  const a=plan(model,context(q,b))
  assert.equal(a.arm,'anchor')
  assert.equal(a.reply.same,'bank')
  assert.equal(a.reply.early,'wing')
  for(const [signal,second] of [[b,'bank'],[result('exited',false,7),'wing']]){
    const calls=[]
    const p=probe(model,q,b,k=>{
      calls.push(k)
      if(k==='anchor')return signal
      assert.equal(k,second)
      return result('saved',true)
    })
    assert.equal(p.better,true)
    assert.deepEqual(calls,['anchor',second])
  }
})
test('a single lucky block cannot replace the incumbent queue',()=>{
  const f={rows:[{...make(45),log:{fixed:{better:false},greedy:{better:false},lookahead:{better:true}}}]}
  const route=folds=>adapt(past,folds).routes['all/false'].pick
  assert.equal(route([f]),'fixed')
  assert.equal(route([f,f]),'lookahead')
  assert.equal(route([f,f,{rows:[1,2,3].map(i=>({...make(i),log:{fixed:{better:true},greedy:{better:true},lookahead:{better:false}}}))}]),'fixed')
})
test('the live choice is paid first, the remaining alternatives complete the training panel',()=>{
  const brain=adapt(past,[])
  for(const route of ['fixed','greedy','lookahead']){
    brain.routes['all/false'].pick=route
    const called=new Set(),t=make(92)
    const e=exercise(q,t.results.base,brain,name=>{called.add(name);return t.results[name]})
    assert.deepEqual([...called].slice(0,2),e.log.live.history.map(r=>r.arm))
    assert.equal(called.size,6)
    assert.equal(e.log.exhaust.better,true)
    assert.equal(e.log.exhaust.history.length,6)
  }
})
test('backtests reject future labels in earlier folds',()=>{
  assert.throws(()=>backtest([{start:1,rows:past},{start:89,rows:[make(89)]}]))
})
