import {test} from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {home,get,indices,validate} from '../scripts/mistvale-evolution-toll-eval-maps.mjs'
import {game} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {join} from 'node:path'

function panel(block=0){
  return indices(block).flatMap(index=>Array.from({length:36},(_,j)=>{
    const i=index*36+j,players=j%3+2
    return {index,i,players,seats:Array.from({length:players},(_,s)=>s),terrain:digest([i]),
      config:{sides:players,seed:0x80000000+i,victory:j<18?'leaders':'eliminate'}}
  }))
}
test('Four complete disjoint batches, rejected positions and unsafe seeds',()=>{
  const all=panel()
  assert.deepEqual(indices(),[14727,14728,14729,14730])
  assert.deepEqual(indices(1),[14731,14732,14733,14734])
  for(const n of [-1,.25,500])assert.throws(()=>indices(n))
  validate(all,[])
  validate(panel(1),all.map(t=>t.terrain),1)
  assert.throws(()=>validate(all,[all.at(-1).terrain]))
  for(const change of [
    x=>x.pop(),
    x=>x[0].seats.reverse(),
    x=>x[2].seats.pop(),
    x=>x[1].terrain=x[0].terrain,
    x=>x[0].config.victory='eliminate',
    x=>x[1].config.seed=0xc0000000,
    x=>x[1].config.seed=0x7fffffff,
    x=>x[1].config.seed=x[0].config.seed
  ]){
    const copy=structuredClone(all)
    change(copy)
    assert.throws(()=>validate(copy,[]))
  }
})
test('Replacement requires a single real seat and a factory',()=>{
  const map=panel()[0]
  for(const [k,f] of [[null,()=>{}],[0,null],[2,()=>{}],[-1,()=>{}],[.5,()=>{}]])
    assert.throws(()=>game(null,{},map,k,f),assert.AssertionError)
})
test('Frozen development panel covers every physical seat, without looking at any results',()=>{
  const dir=join(home,'panel-0'),plan=get(dir,'panel'),excluded=get(dir,'excluded')
  assert.equal(digest(plan),'771127fada2aa45252274e0e355789269268d64483134d6008947902587ee706')
  assert.equal(digest(excluded),plan.excluded)
  assert.equal(excluded.length,13692)
  validate(plan.reserved,excluded)
  const maps=plan.reserved.filter(m=>m.config.victory==='leaders')
  assert.equal(maps.length,72)
  assert.equal(maps.flatMap(t=>t.seats).length,216)
  for(const n of [2,3,4]){
    const group=maps.filter(t=>t.players===n)
    assert.equal(group.length,24)
    for(const fog of ['off','partial','all'])assert.equal(group.filter(t=>t.config.fog===fog).length,8)
    assert.equal(group.filter(t=>!t.config.townLimits?.actions).length,8)
  }
  const control=join(dir,'control'),arm=get(control,'plan')
  assert.equal(arm.panel,digest(plan))
  assert.equal(arm.weights,digest(get(control,'weights')))
  assert.deepEqual(arm.maps,maps.map(({index,i,seats,players,terrain})=>({index,i,seats,players,terrain})))
})
