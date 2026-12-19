import test from 'node:test'
import assert from 'node:assert/strict'
import {fitChoice,fitSearch,available,improves,rank,retry,choose} from '../scripts/mistvale-evolution-estuary-learn.mjs'
import {lookup} from '../scripts/mistvale-evolution-estuary-choose.mjs'

const q={players:3,fog:'all',size:3}
const run=(hash,win,rounds=12,losses=2)=>({hash,win,rounds,losses,timeout:false})
function row(index,win='anchor',i=index){
  const r={base:run('b'+i,false)}
  for(const a of available('all'))r[a]=a===win?run('w'+i,true):r.base
  return {...q,index,i,results:r}
}
test('one batch cannot displace the baseline, even if repeated on many maps',()=>{
  const data=Array.from({length:25},(_,i)=>row(1,'anchor',i))
  assert.equal(choose(fitChoice(data),q),'base')
  data.push(row(2,'anchor',31))
  const p=fitChoice(data)
  assert.equal(choose(p,q),'anchor')
  assert.equal(lookup({sides:3,size:3,fog:'all',seed:123},p),'anchor')
  assert.equal(choose(p,{...q,fog:'off'}),'base')
  assert.equal(lookup({},p),'base')
})
test('a more efficient win must preserve both casualties and deadline',()=>{
  const b=run('w',true)
  assert.equal(improves(b,run('l',false,3,0)),false)
  assert.equal(improves(b,run('q',true,12,1)),true)
  assert.equal(improves(b,run('p',true,9,2)),true)
  assert.equal(improves(b,run('t',true,10,3)),false)
  assert.equal(improves(b,b),false)
})
test('queue remembers equivalent executions and reroutes after the first paid attempt',()=>{
  const history=Array.from({length:20},(_,i)=>{
    const t=row(i,i<13?'anchor':'wing')
    t.results.bank=t.results.anchor
    return t
  })
  const model=fitSearch(history)
  assert.ok(model.every(t=>t.variants.bank.path===t.variants.anchor.path))
  assert.ok(model.every(t=>!Object.hasOwn(t,'i')&&!Object.hasOwn(t,'index')))
  const b=run('b0',false),log=[]
  const one=retry(model,q,b,a=>{
    log.push(a)
    return a==='wing'?run('winner',true):b
  },2)
  assert.deepEqual(log,['anchor','wing'])
  assert.equal(one.better,true)
  assert.equal(one.history[0].different,false)
  assert.equal(one.history[1].different,true)
  assert.equal(rank(model,{...q,fog:'off'},b,[]).scores.flank,undefined)
})
test('the first win does not terminate the budget and cannot be overwritten by a later loss',()=>{
  const history=[row(1),row(2)],b=run('start',false)
  const paid=[run('first',true),run('better',true,8,1),run('loss',false,5,0)]
  const result=retry(fitSearch(history),q,b,()=>paid.shift(),3)
  assert.equal(result.best.hash,'better')
  assert.deepEqual(result.history.map(t=>t.better),[true,true,false])
  assert.equal(new Set(result.history.map(t=>t.arm)).size,3)
})
