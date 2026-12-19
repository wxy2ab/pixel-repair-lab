import assert from 'node:assert/strict'
import test from 'node:test'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {verifyTrace} from '../scripts/mistvale-evolution-inlet-archive-source.mjs'
import {difference} from '../scripts/mistvale-evolution-inlet-pending-wave.mjs'
import {source,arms} from '../scripts/mistvale-evolution-inlet-ground-quartet-play.mjs'

test('Eight sealed SEARCH branches retain receipts, prefixes, deduplication and controls',()=>{
  const {plan,out,base}=source(),key=digest(plan),{map,seat}=plan
  const {rows}=get(out,'sealed-8'),seen=new Set(plan.hashes),traces=[]
  assert.deepEqual(plan,get(out,'plan'))
  assert.deepEqual(rows.map(t=>t.q),arms)
  assert.deepEqual([map.i,seat,base.result.outAt],[432545,0,[8,9,8,null]])
  for(const [j,t] of rows.entries()){
    assert.deepEqual(get(out,'sealed-'+(j+1)),{key,rows:rows.slice(0,j+1)})
    assert.deepEqual(get(out,t.arm),t)
    const {one,link,receipt}=verified(out,key,map,seat,t.arm),{data:d}=one
    verifyTrace(d)
    assert.deepEqual([link,d.combat,receipt.hash,receipt.repairs,d.repairs],[t.link,base.combat,d.hash,0,[]])
    assert.deepEqual(terminal(d,seat),t.y)
    assert.deepEqual(difference(d.trace,base.trace),t.diff)
    assert.equal(t.diff.now[0],seat)
    assert.equal(t.novel,!seen.has(d.hash))
    assert.equal(t.recomputed,t.y.win)
    seen.add(d.hash)
    traces.push(d.trace)
  }
  assert.deepEqual(traces[0],traces[4])
  assert.deepEqual(traces[1],traces[5])
  assert.deepEqual(rows.filter(t=>t.novel&&t.y.win).map(t=>[t.y.rounds,t.y.losses]),[[10,0],[10,1],[12,2]])
  const own=traces[1].filter(([s])=>s===seat)
  assert.equal(own.find(([,r,a])=>a.kind==='move')[1],6)
  assert.deepEqual(own.filter(([,r,a])=>a.kind==='attack').map(([,r,a])=>[r,a.id,a.target]),
    [[9,3,19],[9,3,19],[10,3,7],[10,3,7]])
})
