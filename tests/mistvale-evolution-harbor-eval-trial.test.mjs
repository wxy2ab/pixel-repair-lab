import {test} from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {panel,home,get} from '../scripts/mistvale-evolution-harbor-eval-maps.mjs'
import {duel,inspect,route} from '../scripts/mistvale-evolution-harbor-eval-duel.mjs'
import {compare,summarize} from '../scripts/mistvale-evolution-harbor-eval-trial.mjs'

test('First block and separate unrestricted-duel sample are fixed before observing results',()=>{
  const first=panel().maps.filter(m=>route(m.config)),second=duel()
  assert.equal(first.length,8)
  assert.equal(second.key,'122fb8cc474283a44507decde7804bbb3546cfcb87a0a6ffeb8f3ba107b80fe9')
  assert.equal(second.maps.length,52)
  assert.equal(second.tasks.length,104)
  assert.ok(second.tasks.every(t=>t.players===2))
  assert.equal(new Set(first.concat(second.maps).map(t=>t.terrain)).size,60)
  const all=get(second.dir,'manifest').maps
  const old=get(home,'excluded').concat(get(home,'manifest').maps.map(m=>m.terrain))
  assert.equal(old.length,14412)
  assert.throws(()=>inspect(all,old.concat(second.maps[2].terrain)))
  all[1].config.seed=0xc0000000
  assert.throws(()=>inspect(all,old))
  for(const sides of [2,3,4])for(const actions of [undefined,0,1,2])for(const victory of ['leaders','eliminate']){
    assert.equal(route({sides,townLimits:{actions},victory}),sides===2&&!actions&&victory==='leaders')
  }
})
const end={kind:'end'},move={kind:'move',id:5,x:4,y:6,z:0}
function entry(change){
  const trace=[[0,1,end],[1,1,end],[0,2,move],[0,2,change?move:end],[1,2,end]]
  const value={round:2,action:move,reason:'stage',stage:'harbor',focus:1,goal:[5,9],sighted:false,funds:10}
  return {data:{trace,terrain:'a',combat:31,hash:digest(trace),repairs:[]},
    observations:change?[{value,offset:2}]:[],
    orders:[change?[{...value,offset:2,stage:'command/harbor'}]:[],[]]}
}
test('Same first order and later actual difference are reported separately',()=>{
  const a=entry(false),b=entry(true),t=compare(a,b,0)
  assert.equal(t.edits,1)
  assert.equal(t.opening.offset,2)
  assert.equal(t.difference.offset,3)
  assert.equal(compare(a,structuredClone(a),0).edits,0)
  for(const edit of [
    q=>q.data.trace[1][2]=move,
    q=>q.data.trace[2][2]=end,
    q=>q.data.combat++,
    q=>q.data.repairs.push({offset:1}),
    q=>q.orders[0][0].reason='other',
    q=>q.observations.length=0,
    q=>q.observations[0].offset++,
    q=>q.orders[1].push({offset:1})
  ]){
    const q=structuredClone(b)
    edit(q)
    assert.throws(()=>compare(a,q,0))
  }
  const silent=structuredClone(a)
  silent.data.trace[1][2]=move
  assert.throws(()=>compare(a,silent,0))
})
test('Eligible and unchanged seats stay paired and missing rotations fail closed',()=>{
  const row=(i,seat,active)=>{
    const base={win:!!seat,hash:'a',timeout:false}
    const harbor=active?{...base,hash:'b',win:!seat}:base
    return {i,seat,players:2,active,difference:active?{}:null,edits:+active,repairs:[0,0],results:{base,harbor}}
  }
  const xs=[row(0,0,true),row(0,1,true),row(1,0,false),row(1,1,false)]
  const stats=summarize(xs)
  assert.equal(stats.active,2)
  assert.deepEqual(stats.gained,['0/0'])
  assert.deepEqual(stats.lost,['0/1'])
  assert.equal(stats.play.all.games,4)
  assert.equal(stats.play.all.pairs.harborVsBase.net,0)
  assert.throws(()=>summarize(xs.slice(1)))
  xs[0].active=false
  assert.throws(()=>summarize(xs))
})
