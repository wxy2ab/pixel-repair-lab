import test from 'node:test'
import assert from 'node:assert/strict'
import {extend} from '../scripts/mistvale-evolution-supply-hold-archive.mjs'

function sample(){
  const ids=['miss','old','new'],remaining=['miss','new']
  const tasks=['old','new'].map((id,i)=>({id,j:i,arm:1,mode:'stock',source:id+'-base',
    offset:6,refusal:8,control:{win:!i,winner:i?0:1,rounds:9,losses:5,hash:id+'-before'}}))
  const controls=tasks.map(t=>({id:t.id,j:t.j+1,local:t.j,seat:1,players:2,terrain:'a',combat:1,
    base:t.id+'-original',link:t.source,mode:'supply-stock',arm:t.arm,first:t.offset,result:t.control}))
  const prior={ids,remaining,training:{total:3,after:1},best:[{...controls[0],orders:[{}]}],attempts:controls}
  const attempts=controls.map((t,i)=>({...t,mode:'supply-hold-stock',orders:2,refusal:8,
    file:t.id+'.gz',link:t.id+'-new',control:t.link,result:{win:!!i,winner:i?1:0,rounds:12,
      losses:3,hash:t.id+'-after'}}))
  const w=attempts[1]
  const extra=[{...w,origin:{source:w.link,control:w.control},orders:[{offset:6},{offset:8}]}]
  return {prior,tasks,attempts,extra}
}

test('paired subset preserves each lost solution while retaining wins on an unsolved seat',()=>{
  const {prior,tasks,attempts,extra}=sample()
  const out=extend(prior,tasks,attempts,extra)
  assert.deepEqual(out.added,['new'])
  assert.deepEqual(out.remaining,['miss'])
  assert.equal(out.training.after,2)
  assert.equal(out.best[0],prior.best[0])
  assert.equal(out.best[1],extra[0])
})
test('reject unrelated controls, duplicates, changed combat, stale trace and invented refusal',()=>{
  for(const edit of [
    a=>a.attempts.pop(),
    a=>a.attempts[0].control=a.tasks[1].source,
    a=>a.attempts[0].file=a.attempts[1].file,
    a=>a.attempts[0].seat++,
    a=>a.attempts[0].combat++,
    a=>a.attempts[0].result.hash=a.tasks[0].control.hash,
    a=>a.extra[0].orders[1].offset++,
    a=>a.extra[0].origin.control='other',
    a=>a.extra.pop()
  ]){
    const a=sample()
    edit(a)
    assert.throws(()=>extend(a.prior,a.tasks,a.attempts,a.extra),assert.AssertionError)
  }
})
