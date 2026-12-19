import assert from 'node:assert/strict'
import test from 'node:test'
import {merge,tally} from '../scripts/mistvale-evolution-inlet-duel-review.mjs'

const burst=['base','prior','rapid','rider','band','short']
const contest=['base','prior','shelter','detour','surprise','covered']
function row(arms,i,wins=[]){
  return {i,seat:1,index:151,links:{base:'shared',prior:arms[2]},
    results:Object.fromEntries(arms.map(a=>[a,{win:wins.includes(a),hash:a,timeout:false}]))}
}
test('join by map and seat, fail on corrupt baselines or duplicate rows',()=>{
  const left=[row(burst,1),row(burst,2)]
  const right=[row(contest,2),row(contest,1)]
  const result=merge(left,right)
  assert.deepEqual(result.map(t=>t.i),[1,2])
  assert.equal(result[1].links.prior,'rapid')
  assert.equal(result[1].links.contestPrior,'shelter')
  assert.throws(()=>merge(left,[right[0],right[0]]))
  for(const edit of [
    r=>{r.seat=0},
    r=>{r.results.base.hash='bad'},
    r=>{r.results.prior.hash='bad'},
    r=>{r.links.base='bad'}
  ]){
    const copy=structuredClone(right)
    edit(copy[0])
    assert.throws(()=>merge(left,copy),assert.AssertionError)
  }
})
test('separate exact wins, unique winning traces, complementary rescues and unsolved seats',()=>{
  const outcomes=[['rider'],['rider','detour'],['prior'],['base'],[],['covered']]
  const panel=arms=>outcomes.map((w,j)=>row(arms,j,w))
  const l=panel(burst),r=panel(contest)
  r[1].results.detour.hash='rider'
  const s=tally(merge(l,r))
  assert.equal(s.seats,6)
  assert.equal(s.solved,5)
  assert.equal(s.noBase,2)
  assert.deepEqual(s.unresolved,['4/1'])
  assert.deepEqual([s.rescuedByMoves,s.onlyBurst,s.onlyContest,s.both],[3,1,1,1])
  assert.deepEqual([s.arms.rider.rescue,s.arms.rider.lost,s.arms.rider.net],[2,1,1])
  assert.equal(s.arms.rider.sole,1)
  assert.equal(s.arms.detour.sole,0)
  assert.equal(s.onlyOneWinningTrace,5)
  assert.equal(s.uniqueTraces,59)
})
