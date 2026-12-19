import test from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {commit,score,compare} from '../scripts/mistvale-evolution-harbor-river-forward.mjs'

function panel(index=44){
  const maps=[2,3,4].flatMap(n=>Array.from({length:6},(_,j)=>{
    const i=n*10+j
    return {i,config:{sides:n,seed:i+1,victory:'leaders'}}
  }))
  const plan={split:'search',domain:'A',weights:'W',base:{},maps,index}
  const pack={domain:plan.domain,weights:plan.weights,base:digest(plan.base),
    routes:{2:'base',3:'shared',4:'staged'},forBatch:index}
  return {plan,pack}
}
test('decisions require matching training context, safe seeds, complete terrain groups and chronology',()=>{
  const {plan,pack}=panel()
  for(const patch of [{split:'dev'},{index:43},{weights:'other'},{base:{expert:1}},{domain:'B'},
    {maps:plan.maps.slice(1)},{maps:[...plan.maps.slice(0,-1),plan.maps.at(-2)]}])
    assert.throws(()=>commit({...plan,...patch},pack))
  for(const patch of [{seed:0},{seed:0x80000000},{victory:'eliminate'}]){
    const changed=structuredClone(plan)
    Object.assign(changed.maps[0].config,patch)
    assert.throws(()=>commit(changed,pack))
  }
  assert.throws(()=>commit(plan,{...pack,routes:{...pack.routes,4:'experimental'}}))
})
test('pilot assignments rotate independently of outcomes and all seats in the same group use the same arm',()=>{
  for(let index=44;index<52;index++){
    const {plan,pack}=panel(index)
    const {chosen,pilots}=commit(plan,pack)
    assert.equal(chosen.length,54)
    assert.equal(pilots.length,3)
    for(const {players:n,seat,i,arm} of pilots){
      assert.equal(arm,pack.routes[n])
      assert.equal(seat,(index-44)%n)
      assert.equal(i,n*10+(index-44)%6)
      const group=chosen.filter(t=>t.players===n)
      assert.equal(group.length,n*6)
      assert.ok(group.every(t=>t.arm===arm))
    }
  }
})
test('future labels can change a score but cannot replace a frozen selection',()=>{
  const {plan,pack}=panel()
  const before=commit(plan,pack),copy=structuredClone(before)
  const result=win=>({win,timeout:false,hash:win?'W':'L'})
  const rows=before.chosen.map(({i,seat,players})=>({i,seat,terrain:String(i),players,
    base:result(false),staged:result(seat===0),shared:result(true)}))
  const stats=score(before,rows)
  assert.deepEqual(stats.all.deployed.wins,24)
  assert.deepEqual(stats.all.shared.wins,54)
  assert.equal(stats.all.deployed.maps,18)
  assert.equal(stats.byPlayers[2].deployed.wins,0)
  assert.equal(stats.byPlayers[3].deployed.wins,18)
  assert.equal(stats.byPlayers[4].deployed.wins,6)
  assert.throws(()=>score(before,[...rows.slice(1),rows[1]]))
  assert.throws(()=>score(before,rows.slice(1)))
  assert.deepEqual(before,copy)
})
test('on-policy replay checks commands, combat, result and policy interventions even if final winners agree',()=>{
  const a={data:{combat:45,trace:[[0,1,{kind:'end'}]],terrain:'A',hash:'H',result:{winner:1}},orders:[[]]}
  compare(a,structuredClone(a))
  for(const patch of [{combat:57},{trace:[]},{terrain:'B'},{hash:'Z'},{result:{winner:0}}])
    assert.throws(()=>compare(a,{...a,data:{...a.data,...patch}}))
  assert.throws(()=>compare(a,{...a,orders:[]}))
})
