import test from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {queue,validateDraw,separate} from '../scripts/mistvale-evolution-inlet-ladder-arena-panel.mjs'
import {descriptor,summarize} from '../scripts/mistvale-evolution-inlet-ladder-arena.mjs'
import {divergence} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
import {smoke} from '../scripts/mistvale-evolution-inlet-ladder-arena-smoke.mjs'
import {probe} from '../scripts/mistvale-evolution-inlet-ladder-arena-probe.mjs'

setPriority(0,constants.priority.PRIORITY_LOW)
const eq=assert.deepEqual
test('immutable balanced DEV manifest and disjoint namespaces, no game reads',()=>{
  const {key,maps}=queue()
  eq(key,'d67041e277465b6e4fa3e616529291425809b6ce13890f6498a384672c424ad3')
  eq([maps.length,maps[0].i,maps.at(-1).i,maps.flatMap(t=>t.seats).length],[360,543636,543995,1080])
  for(const m of maps)assert.ok(m.config.seed>=0x80000000&&m.config.seed<0xc0000000)
  for(const mutate of [
    a=>a[1].terrain=a[0].terrain,
    a=>a[0].config.seed=0xc0000000,
    a=>a[2].config.seed=0x7fffffff,
    a=>a[1].seats.reverse(),
    a=>a[1].config.seed=a[0].config.seed,
    a=>a.pop()
  ]){
    const copy=structuredClone(maps)
    mutate(copy)
    assert.throws(()=>validateDraw(copy))
  }
  const t=maps[0]
  assert.throws(()=>separate(maps,{seeds:new Set([t.config.seed]),terrain:new Set()}),/seed/)
  assert.throws(()=>separate(maps,{seeds:new Set(),terrain:new Set([t.terrain])}),/terrain/)
})
test('default portable descriptor excludes all retrospective labels and search heads',()=>{
  const model={live:Array(33).fill(.05),team:Array(32).fill(.02),threshold:.04,margin:.04}
  const d=descriptor({model:{...model,rescue:[1],refine:[1],labels:[1],wide:true}})
  eq([d.entry,d.symbol,d.model],['mistvale-evolution-inlet-ladder-policy.mjs','player',model])
  assert.throws(()=>descriptor({model:{...model,team:[1]}}))
  assert.throws(()=>descriptor({model:{...model,threshold:NaN}}))
  assert.throws(()=>descriptor({entry:'../escape.mjs',model}))
})
test('reject any pre-intervention change by an opponent and any change in combat stream',()=>{
  const d={combat:3,terrain:'a',trace:[[1,1,{kind:'end'}],[0,2,{kind:'end'}]]}
  const child=structuredClone(d)
  child.trace[1][2]={kind:'move'}
  eq(divergence(d,child,0),1)
  assert.throws(()=>divergence(d,child,1))
  assert.throws(()=>divergence(d,{...child,combat:4},0))
  assert.throws(()=>divergence(d,{...child,trace:child.trace.slice(0,1)},0))
})
test('synthetic paired totals keep timeouts, unchanged seats and whole maps',()=>{
  const maps=Array.from({length:360},(_,i)=>({i,players:i%3+2,seats:Array.from({length:i%3+2},(_,j)=>j)}))
  const all=maps.map(({i,players,seats})=>({rows:seats.map(seat=>{
    const shoal={win:seat===0&&i!==3,timeout:i===3}
    const changed=i===0&&seat===1||i===1&&seat===0
    const candidate=changed?{win:!shoal.win,timeout:false}:shoal
    return {i,players,seat,first:changed?10:null,links:{shoal:'b/'+i,candidate:'c/'+i+'/'+seat},
      results:{candidate,shoal},routes:{candidate:'candidate',shoal:'shoal'}}
  })}))
  const t=summarize(all,maps),a=t.all
  eq([t.games,a.n,a.b,a.gain,a.loss,a.changed,a.delta,a.aTimeout,a.bTimeout],[1440,1080,359,1,1,2,0,2,2])
  eq(t.players.map(p=>[p.n,p.gain,p.loss]),[[240,1,0],[360,0,1],[480,0,0]])
  assert.throws(()=>summarize(all.slice(0,1),maps))
})
test('native SEARCH symmetry and one real counterfactual on the same map',()=>{
  const result=smoke(true)
  eq([result.i,result.games,result.equal],[8278,4,3])
  for(const row of result.rows)eq([row.receipt.n,row.receipt.repairs],[466,0])
  const q=probe(true)
  eq([q.i,q.seat,q.offset,q.prior.target,q.action.target,q.receipt.repairs],[8278,0,310,7,8,0])
})
