import assert from 'node:assert/strict'
import test from 'node:test'
import {all,family,walk,rank,opening,historical,measure,ceiling} from './mistvale-evolution-delta-rank-policy.mjs'
import {merge} from './mistvale-evolution-delta-rank-search.mjs'
import {records} from './mistvale-evolution-bay-contact.mjs'
import {panel} from './mistvale-evolution-delta-games.mjs'
import {route} from './mistvale-evolution-delta-rank-router.mjs'

const e=(arm,win,rounds=10,losses=3,hash=arm)=>({arm,win,rounds,losses,hash,actions:50,timeout:false})
const pay=(x,...names)=>measure(x,names.map(arm=>({arm})))
test('charge repeated trajectories once per attempt, never award them twice',()=>{
  const x={base:e('base',false),surge:e('surge',false,10,3,'base'),
    pair:e('pair',true),spear:e('spear',true,10,3,'pair'),veil:e('veil',true,10,2)}
  const a=pay(x,'surge','pair','spear','veil')
  assert.deepEqual([a.paid,a.unique,a.duplicates,a.steps,a.refined,a.repeated,a.switched],[4,2,2,2,1,1,1])
  assert.deepEqual(a.accepted,['pair','veil'])
  assert.equal(ceiling(x,['surge','pair','spear']).repeated,0)
  assert.equal(ceiling(x,['surge','pair','spear','veil']).repeated,1)
})
test('a shorter win with more casualties cannot displace the incumbent',()=>{
  const x={base:e('base',true),surge:e('surge',true,9,4),column:e('column',true,8,3),
    solo:e('solo',true,8,1),ward:e('ward',false,1,0)}
  const a=pay(x,'surge','column','solo','ward')
  assert.deepEqual([a.steps,a.rounds,a.losses,a.rescued,a.same],[2,2,2,0,1])
  assert.equal(a.best,'solo')
  assert.equal(a.refined,2)
})
test('all-failed or identical games stay in the denominator',()=>{
  const x={base:e('base',false),spear:e('spear',false),pair:e('pair',false,10,3,'spear')}
  const a=pay(x,'spear','pair')
  assert.equal(a.best,'base')
  assert.deepEqual([a.paid,a.steps,a.duplicates,a.won],[2,0,1,0])
})

const rows=()=>merge(records(43),panel(43).rows)
test('mismatched anchor or missing opponent seat is rejected',()=>{
  const d=panel(43).rows,b=records(43)
  assert.throws(()=>merge(b,d.slice(1)))
  assert.throws(()=>merge(b,d.toReversed()))
  d[0].links.base='wrong'
  assert.throws(()=>merge(b,d))
})
test('no leak from later batches or unpaid outcomes',()=>{
  const sample=rows(),history=sample.map(historical),t={...sample[0],index:44}
  const first=walk(history,t,'rank18',1)[0].arm
  const second=walk(history,t,'rank18',2)[1].arm
  const permitted=new Set(['base',first,second])
  const restrict=o=>new Proxy(o,{get(obj,name){assert.ok(permitted.has(name));return obj[name]}})
  const limited={...t,results:restrict(t.results),contact:restrict(t.contact)}
  assert.deepEqual(walk(history,limited,'rank18',2),walk(history,t,'rank18',2))
  const s=opening(t)
  assert.throws(()=>rank([...history,{...history[0],index:44}],s))
  assert.throws(()=>rank([...history,{...history[0],index:45}],s))
  const paid={...s,done:[...s.done,history[0].byArm[first]]}
  assert.ok(!rank(history,paid).some(q=>q.arm===first))
})
test('shared first choice, then three siblings per group or six different groups',()=>{
  const sample=rows(),history=sample.map(historical)
  assert.equal(all.length,18)
  const t={...sample[0],index:44}
  const [free,hold,spread,prior]=['rank18','hold18','switch18','static18'].map(m=>walk(history,t,m))
  assert.equal(new Set([free,hold,spread,prior].map(p=>p[0].arm)).size,1)
  assert.equal(new Set(hold.map(q=>family[q.arm])).size,2)
  assert.equal(new Set(hold.slice(0,3).map(q=>family[q.arm])).size,1)
  assert.equal(new Set(spread.map(q=>family[q.arm])).size,6)
})
test('continuation rule rejects leakage and uses only a previously revealed first response',()=>{
  const x={index:50,players:3,prior:false,won:false,better:false,family:'raid',signal:'unfinished'}
  const prior={...x,index:49,payoff:{hold18:1,switch18:0,rank18:0}}
  assert.equal(route([],x).rule,'rank18')
  assert.equal(route([prior],x).rule,'hold18')
  assert.throws(()=>route([{...prior,index:50}],x))
  assert.throws(()=>route([{...prior,index:51}],x))
})
