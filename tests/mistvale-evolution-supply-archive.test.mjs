import test from 'node:test'
import assert from 'node:assert/strict'
import {incremental} from '../scripts/mistvale-evolution-supply-archive.mjs'

function sample(){
  const prior={ids:['old','new','lost'],remaining:['new','lost'],training:{total:3,after:1},best:[{id:'old'}]}
  const attempts=[]
  for(const [local,id] of prior.remaining.entries()){
    for(const [arm,mode] of ['supply-stock','supply-hero','vigil-cycle'].entries()){
      const file=id+mode
      attempts.push({id,j:local+1,local,seat:1,file,link:file+'-link',arm,mode,orders:1,
        result:{win:id==='new'&&arm<2,winner:1,rounds:8,losses:1-arm,hash:file+'-trace'}})
    }
  }
  const extra=attempts.filter(t=>t.result.win).map(t=>({...t,origin:{source:t.link},orders:[{}]}))
  return {prior,attempts,extra}
}
test('only previously unsolved jobs enter the incremental index',()=>{
  const {prior,attempts,extra}=sample()
  const s=incremental(prior,attempts,extra)
  assert.deepEqual(s.added,['new'])
  assert.deepEqual(s.remaining,['lost'])
  assert.equal(s.best[0],prior.best[0])
  assert.equal(s.best[1].mode,'supply-hero')
  assert.equal(s.training.after,2)
})
test('missing cycle data, forged participation, duplicated branches and wrong provenance are rejected',()=>{
  for(const edit of [
    x=>x.attempts.pop(),
    x=>x.attempts[0].id='old',
    x=>x.attempts[0].j=0,
    x=>x.attempts[0].local=1,
    x=>x.attempts[1].arm=0,
    x=>x.attempts[1].file=x.attempts[0].file,
    x=>x.extra[0].origin.source='other',
    x=>x.extra.pop()
  ]){
    const a=sample()
    edit(a)
    assert.throws(()=>incremental(a.prior,a.attempts,a.extra),assert.AssertionError)
  }
})
