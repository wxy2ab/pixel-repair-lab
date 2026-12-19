import assert from 'node:assert/strict'
import test from 'node:test'
import {readIndex as previous,identity} from '../scripts/mistvale-evolution-inlet-advance-retry-index.mjs'
import {parent,readIndex,status,evidence,totals,ref} from '../scripts/mistvale-evolution-inlet-advance-rescue-index.mjs'

const db=readIndex(33),old=previous(parent)
test('A frozen 33-panel prefix is internally consistent while the follower advances',()=>{
  assert.ok(status().n>=33)
  assert.equal(db.summary.key,'5efa1cdd5b4914d602b1111fadda10e34053569a36f1126b1e13f548b08727b9')
  assert.deepEqual(db.summary.total,{seats:192,attempts:1383,unique:1027,wins:442,
    original:95,solved:141,rescued:46,improved:33})
  assert.deepEqual(db.summary.stats.tagged,{actions:744,conversion:744,growth:0,hero:62,troop:250,
    build:61,upgrade:0,capital:0,buy:0,sell:371,other:0})
  assert.equal(db.samples.filter(t=>t.rescueAdded).length,128)
  assert.equal(db.summary.unresolved.length,51)
  assert.equal(db.summary.stats.correctedArms,130)
  assert.deepEqual(old.summary.total,readIndex(0).summary.total)
})
test('All corrected observations match physical seat commands and leave their old IDs intact',()=>{
  const lookup=new Map(db.samples.map(t=>[t.id,t]))
  for(const p of db.panels){
    const r=db.seat(p.i,p.seat),origin=old.seat(p.i,p.seat)
    assert.deepEqual(origin.frontier,[])
    assert.deepEqual(r.attempts.slice(0,origin.attempts.length),origin.attempts)
    for(const t of p.results){
      const key=identity(p.i,p.seat,t.y.hash)
      const sample=lookup.get(key),j=sample.sources.indexOf(t.attempt)
      assert.ok(j>=0)
      const one=db.trace(key,j)
      assert.deepEqual(t.purchases,t.economy.filter(e=>e.stage!==null))
      assert.equal(t.reportedPurchases,0)
      const byOrder=one.orders[p.seat].filter(t=>t.stage==='command/conversion'||t.stage==='command/growth')
      assert.deepEqual(t.purchases.map(e=>e.offset),byOrder.map(e=>e.offset))
      for(const e of t.economy)
        assert.deepEqual(one.data.trace[e.offset],[p.seat,e.round,e.action])
      assert.equal(r.attempts[t.attempt].weight,Number(j===0))
    }
  }
})
test('Same-seat line timing, hall building and actual hero hiring are distinguishable',()=>{
  const p=db.panels[27]
  assert.deepEqual([p.i,p.seat],[432744,1])
  const a=Object.fromEntries(p.results.map(t=>[t.arm,t]))
  assert.equal(a['line-6'].y.win,true)
  assert.equal(a['line-5'].y.win,false)
  assert.deepEqual(a['line-6'].purchases.filter(e=>e.kind==='troop').map(e=>e.action.type),['thornbow','thornbow'])
  assert.deepEqual(a['guild-6'].purchases.map(e=>e.kind),['build','sell','hero'])
  assert.deepEqual(a['guild-5'].purchases.map(e=>e.kind),['build','sell','sell'])
})
test('Growth, clearing and untagged baseline behaviour stay separate, malformed orders fail closed',()=>{
  const build={kind:'economy',op:'upgrade',type:'market'},pay={kind:'economy',op:'buy',type:'gem'}
  const move={kind:'move',id:5,x:1,y:1},troop={kind:'recruit',type:'archer'}
  const one={data:{trace:[[0,1,build],[1,1,pay],[0,2,pay],[0,6,move],[0,6,troop]]},
    orders:[[{offset:0,stage:'command/growth',round:1,action:build},
      {offset:3,stage:'command/clear',round:6,action:move},
      {offset:4,stage:'command/conversion',round:6,action:troop}],[]]}
  const {purchases,economy}=evidence(one,0)
  assert.deepEqual(purchases.map(t=>t.offset),[0,4])
  assert.deepEqual(economy.map(t=>t.offset),[0,2,4])
  assert.equal(totals(purchases).growth,1)
  assert.equal(totals(economy).buy,1)
  assert.throws(()=>ref(2,'0'.repeat(64),1,'../x'))
  for(const change of [{stage:'conversion'},{round:5},{action:move},{offset:1}]){
    const bad=structuredClone(one)
    Object.assign(bad.orders[0][0],change)
    assert.throws(()=>evidence(bad,0))
  }
  one.orders[0].push(one.orders[0][0])
  assert.throws(()=>evidence(one,0),/Repeated/)
})
