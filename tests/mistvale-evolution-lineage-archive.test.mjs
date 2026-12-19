import test from 'node:test'
import assert from 'node:assert/strict'
import {integrate} from '../scripts/mistvale-evolution-lineage-archive.mjs'

function sample(){
  const ids=['solved','next']
  const anchor={id:'next',seat:1,players:3,j:1,terrain:'t',base:'trace',combat:14}
  const parent={...anchor,link:'parent',result:{win:false,hash:'root'}}
  const prior={ids,best:[{id:'solved'}],remaining:['next'],attempts:[parent],training:{total:2,after:1}}
  const tasks=[{id:'next',root:'parent'}]
  const attempts=['growth','squad','heroes'].map((mode,stage)=>({...anchor,stage,local:0,
    file:mode+'.gz',link:mode,first:1,pivot:stage+2,orders:1,extends:true,round:stage+2,
    mode:'lineage-'+mode,parent:['parent','growth','squad'][stage],
    result:{win:!!stage,winner:stage?1:0,rounds:21,losses:5-stage,hash:'trace-'+stage}}))
  const extra=attempts.slice(1).map(t=>({...t,orders:[{offset:t.pivot}],
    origin:{source:t.link,parent:t.parent}}))
  return {prior,tasks,attempts,extra}
}
test('two victories on the same assignment count once and prefer the lower loss',()=>{
  const {prior,tasks,attempts,extra}=sample(),result=integrate(prior,tasks,attempts,extra)
  assert.deepEqual(result.added,['next'])
  assert.equal(result.best[1],extra[1])
  assert.equal(result.training.after,2)
})
test('reject forged parentage, stale traces, changed seats, fake continuations or missing wins',()=>{
  const corruptions=[x=>x.attempts[0].seat++,x=>x.tasks[0].root='another',x=>x.attempts[2].parent='parent',
    x=>x.attempts[1].round=2,x=>x.attempts[2].result.hash='root',
    x=>x.attempts.pop(),x=>x.extra.pop(),x=>x.extra[0].origin.source='fake']
  for(const corrupt of corruptions){
    const x=sample()
    corrupt(x)
    assert.throws(()=>integrate(x.prior,x.tasks,x.attempts,x.extra))
  }
})
