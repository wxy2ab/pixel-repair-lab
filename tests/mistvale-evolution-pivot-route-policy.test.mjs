import test from 'node:test'
import assert from 'node:assert/strict'
import {nextLord,enemies,pivot} from '../scripts/mistvale-evolution-pivot-route-policy.mjs'
import {selected,ticket} from '../scripts/mistvale-evolution-pivot-route-games.mjs'
import {pairing,range} from '../scripts/mistvale-evolution-pivot-route-archive.mjs'
import {common,selected as early} from '../scripts/mistvale-evolution-pivot-route-entry.mjs'
import {pairing as merged} from '../scripts/mistvale-evolution-pivot-route-entry-archive.mjs'
import {route} from '../scripts/mistvale-evolution-pivot-route-entry-policy.mjs'
import {contrast} from '../scripts/mistvale-evolution-pivot-route-audit.mjs'

const distance=(a,b)=>Math.abs(a.x-b.x)
const fighter=(x,side=0,hp=40)=>({x,side,hp})
const stats={mp:5,reach:2,attacks:[{damage:12,strikes:2}]}
test('third arrival, not one isolated fighter, determines the next replenishment target',()=>{
  const line=[fighter(16),fighter(1),fighter(2),fighter(3)]
  const c={chief:fighter(0),line,range:new Map(line.map(u=>[u,stats])),
    ranked:[16,2,8].map((x,j)=>({side:j+1,lord:null,goal:{x},guarded:0,units:[]}))}
  assert.equal(nextLord(distance,c,2).side,3)
  c.ranked[2].goal=null
  assert.equal(nextLord(distance,c,2).side,1)
  c.ranked[0].goal=null
  assert.equal(nextLord(distance,c,2),undefined)
})
test('mop-up attacks the actual leaderless army while ward considers any threat to home',()=>{
  const foes=[fighter(14,1),fighter(5,2),fighter(5,3,10)]
  const c={chief:fighter(0),foes,line:[fighter(9)],range:new Map(foes.map(u=>[u,stats]))}
  const sides=k=>enemies(distance,c,1,k).map(t=>t.enemy.side)
  assert.deepEqual(sides('sweep'),[1])
  assert.deepEqual(sides('ward'),[3,2])
  foes[2].hp=0
  assert.deepEqual(sides('ward'),[2])
  assert.throws(()=>pivot({},null,null,'unknown',[]))
  assert.throws(()=>route({},null,null,'unknown',[]))
})
test('the post-kill pool is disjoint from untriggered controls and bound to the same unsolved tasks',()=>{
  const pool=[1,2,3].map(i=>({i,seat:0,terrain:'m'+i,score:{win:false}}))
  const attempts=pool.map(t=>({id:t.i+'/0',terrain:t.terrain,k:'pressure',score:t.score}))
  const controls=new Map(attempts.map((t,j)=>[t.id,{...t,release:j===1?null:7}]))
  const ids=f=>f(pool,attempts,pool,controls).map(t=>t.i)
  assert.deepEqual(ids(selected),[1,3])
  assert.deepEqual(ids(early),[2,1,3])
  attempts[0].terrain='other'
  assert.throws(()=>ids(selected))
  assert.throws(()=>ids(early))
})
const entry=()=>({data:{combat:3,terrain:'m',trace:[[0,2,{kind:'end'}],[1,2,{kind:'move'}],
  [1,2,{kind:'use',item:'tailwind'}],[1,2,{kind:'end'}]]},log:[{round:2,assignment:1,bids:[{side:1},{side:2}]}]})
test('changing front requires the same public bids, opposite choice, first-turn prefix and combat stream',()=>{
  const a=entry(),b=entry()
  assert.throws(()=>common(a,b,1,'fork'))
  b.log[0].assignment=2
  b.data.trace[1][2]={kind:'attack'}
  const p=common(a,b,1,'fork')
  assert.deepEqual([p.through,p.mode,p.from,p.to],[1,'fork',1,2])
  b.log[0].bids[0].side=8
  assert.throws(()=>common(a,b,1,'fork'))
  b.log=structuredClone(a.log);b.log[0].assignment=2
  b.data.trace[0][1]=1
  assert.throws(()=>common(a,b,1,'fork'))
  b.data.trace[0][1]=2;b.data.combat=9
  assert.throws(()=>common(a,b,1,'fork'))
})
test('with no comparable opponent, the first movement refill remains in the prefix',()=>{
  const a=entry(),b=entry()
  a.log=[];b.log=[{round:2,cut:true}]
  b.data.trace[3][2]={kind:'guard'}
  const p=common(a,b,1,'fork')
  assert.deepEqual([p.mode,p.through],['trim',3])
  b.data.trace[2][2].item='elixir'
  assert.throws(()=>common(a,b,1,'fork'))
})
test('per-seat grouping detects duplicate trials, shared-prefix mismatches and redundant full traces',()=>{
  const row=(k,hash)=>({k,id:'2/1',before:{hash:'base'},shared:{through:10},score:{hash},changed:hash!=='base'})
  const a=[row('raid','x'),row('ward','x'),row('sweep','base')]
  assert.deepEqual(pairing(a),{distinct:2,changed:1})
  assert.throws(()=>pairing([...a,a[0]]))
  const e=row('fork','y')
  e.shared.through=2
  assert.throws(()=>pairing([...a,e]))
  assert.deepEqual(merged([...a,e]),{distinct:3,changed:2})
  e.before.hash='tampered'
  assert.throws(()=>merged([...a,e]))
})
test('job identity includes the policy and proof; disallow illegal branch and path names',()=>{
  const db={key:'k',dir:'d'},t={i:1,seat:2},src={proof:{map:3},env:{config:{policy:1}}}
  const req=k=>ticket(db,t,src,k).request
  const x=req('ward')
  assert.notEqual(x,req('raid'))
  src.env.config.policy++
  assert.notEqual(x,req('ward'))
  src.env.config.policy--;src.proof.map++
  assert.notEqual(x,req('ward'))
  assert.throws(()=>req('fork'))
  assert.throws(()=>range('ward-2-26',25))
  assert.throws(()=>range('../ward-0-2',25))
  assert.deepEqual(range('sweep-0-25',25),{from:0,to:25,k:'sweep'})
})
test('do not extrapolate loss totals when an army did not return to the selected window',()=>{
  const state=(complete,losses)=>({complete,losses,army:10-losses,own:50,opposition:1,remnants:3})
  const entry=(sever,ward)=>({outcomes:{sever,ward}})
  const x=contrast([entry(state(true,4),state(true,2)),entry(state(false,7),state(true,3))],'ward')
  assert.deepEqual([x.n,x.paired,x.survived,x.losses,x.army],[2,1,1,-2,2])
})
