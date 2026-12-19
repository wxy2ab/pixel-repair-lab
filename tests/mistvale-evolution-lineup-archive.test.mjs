import test from 'node:test'
import assert from 'node:assert/strict'
import {integrate} from '../scripts/mistvale-evolution-lineup-archive.mjs'
import {confirm,prefixes} from '../scripts/mistvale-evolution-lineup-prefix.mjs'

function example(){
  const ids=['old','a','b']
  const prior={ids,remaining:ids.slice(1),training:{total:3,after:1},best:[{id:'old'}]}
  function arm(id,mode,win,rounds=30){
    const j=ids.indexOf(id)
    return {id,j,local:j-1,mode:'lineup-'+mode,file:id+mode+'.gz',link:id+mode,
      combat:412,terrain:'flat',base:id+'base',seat:1,players:3,orders:1,
      result:{win,rounds,winner:win?1:2,losses:4}}
  }
  const attempts=[arm('a','hall',true),arm('a','wing',false),arm('b','hall',false),
    arm('b','wing',false),arm('a','hallprefixa',true,25),arm('b','portfolio',true)]
  const extra=attempts.filter(t=>t.result.win).map(t=>({...t,origin:{source:t.link},orders:[{}]}))
  const branches=[{id:'a',mode:'hallprefixa',source:'ahall'}]
  const subset=['b']
  return {prior,attempts,extra,subset,branches}
}
test('new wins are unique by assignment and a shorter prefix can supersede its parent',()=>{
  const {prior,attempts,extra,subset,branches}=example()
  const all=integrate(prior,attempts,extra,subset,branches)
  assert.deepEqual(all.added,['a','b'])
  assert.equal(all.best[1],extra[1])
  assert.equal(all.training.after,3)
})
test('reject unconstrained attempts, changed physical assignment and missing source proof',()=>{
  for(const bad of [
    a=>a.attempts[0].link='other',
    a=>a.attempts[4].combat++,
    a=>a.attempts[5].local=0,
    a=>a.extra.pop(),
    a=>a.branches[0].source='awing',
    a=>a.subset.push('b')
  ]){
    const a=example()
    bad(a)
    assert.throws(()=>integrate(a.prior,a.attempts,a.extra,a.subset,a.branches))
  }
})
test('truncation tests each acquired unit count, leaving construction and the real prefix intact',()=>{
  const parent={events:[{role:'hall',offset:1},{role:'shield',offset:2},{role:'heal',offset:4}],
    trace:['x','hall','shield','move','heal']}
  const child={events:parent.events.slice(0,2),trace:['x','hall','shield','other']}
  assert.equal(confirm(parent,child,1),2)
  child.trace[1]='wrong'
  assert.throws(()=>confirm(parent,child,1))
  const db={rows:[{id:'map',mode:'hall',steps:3,result:{win:true}}],
    plan:{tasks:[{id:'map',mode:'hall',policy:{goals:['shield','heal','power']}}]}}
  assert.deepEqual(prefixes(db).map(t=>t.policy.goals),[['shield'],['shield','heal']])
})
