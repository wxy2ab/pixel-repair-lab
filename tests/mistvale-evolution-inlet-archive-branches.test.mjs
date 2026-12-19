import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {checkPrefix,checkStatus,snapshot,root,parent} from '../scripts/mistvale-evolution-inlet-archive-branches.mjs'

function pair(){
  const was={kind:'end'},move={kind:'move',id:7,x:4,y:3},action={kind:'attack',id:7,target:12}
  const before={data:{trace:[[0,11,move],[0,11,was]],combat:317,repairs:[]},
    orders:[[{round:11,offset:0,action:move}]],observations:[{offset:0,value:'start'}]}
  const one=structuredClone(before)
  one.data.trace[1][2]=action
  one.orders[0].push({round:11,offset:1,action})
  one.observations.push({offset:1,value:'next'})
  return {before,one,p:{point:{offset:1,round:11,was},action}}
}
test('a branch can change orders and observations starting exactly at the declared offset',()=>{
  const {before,one,p}=pair()
  const r=checkPrefix(before,one,0,p)
  assert.deepEqual([r.events,r.commands,r.trace],[1,1,digest(before.data.trace.slice(0,1))])
  for(const edit of [q=>q.one.data.trace[0][1]=12,q=>q.one.data.combat=12,
    q=>q.one.orders[0][0].why='different',q=>q.one.orders[0].splice(0,1),
    q=>q.one.observations[0].value='later',q=>q.one.observations.push({offset:0,value:4}),
    q=>q.one.orders[0][1].offset=0,q=>q.one.data.repairs.push('replacement')]){
    const q=pair()
    edit(q)
    assert.throws(()=>checkPrefix(q.before,q.one,0,q.p))
  }
})
test('confirmation is mandatory on each first branch and all improvements',()=>{
  const before={win:true,rounds:12,losses:4},after={...before,hash:'x'}
  const t={before,after,accepted:false,duplicate:false,confirmed:true},seen=new Set()
  checkStatus(t,0,seen)
  assert.throws(()=>checkStatus(t,0,seen))
  assert.throws(()=>checkStatus({...t,confirmed:false},0,new Set()))
  checkStatus({...t,confirmed:false,duplicate:true},1,seen)
  const improved={...t,accepted:true,after:{...after,losses:3}}
  checkStatus(improved,1,new Set())
  assert.throws(()=>checkStatus({...improved,confirmed:false},1,new Set()))
  assert.throws(()=>checkStatus({...improved,accepted:false},1,new Set()))
})

test('four sealed pages append 12 different traces to the frozen wave without a change in the frontier',()=>{
  const key='ab4a313be2b8c929db3552e26db20dd01b1403e8f8590460664e26ab4ba6b0f3',d=join(root,key)
  const s=snapshot(key),p=get(d,'plan'),rows=get(d,'additions')
  assert.deepEqual([s.parent,s.visits,s.accepted,s.confirmed],[parent,4,5,7])
  assert.deepEqual([digest(rows),s.effects,s.before.pending,s.stats.pending],[p.additions,{unchanged:4},1122,1122])
  assert.deepEqual([s.stats.attempts-s.before.attempts,s.stats.unique-s.before.unique,s.stats.wins-s.before.wins],[12,12,12])
  assert.ok(rows.every(t=>t.stream==='polish-branches'&&t.weight===1&&!t.kept))
  assert.equal(rows.filter(t=>t.confirmed).length,7)
  assert.ok(rows.every(t=>!t.accepted||t.confirmed))
  assert.equal(rows.reduce((v,t)=>v+t.proof.commands,0),116)
  assert.equal(rows.reduce((v,t)=>v+t.proof.events,0),15)
  assert.throws(()=>snapshot('../bad'))
})
