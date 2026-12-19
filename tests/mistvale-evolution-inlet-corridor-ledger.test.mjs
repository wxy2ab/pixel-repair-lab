import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readLedger,verifyExtra,closest} from '../scripts/mistvale-evolution-inlet-corridor-ledger.mjs'

const db=readLedger(),eq=assert.deepEqual
test('all 96 anchored SEARCH seats keep unique traces and exact gains',()=>{
  const s=db.summary
  eq([s.maps,s.seats,s.attempts,s.files,s.unique,s.wins],[48,96,1201,1027,878,447])
  eq([s.original,s.solved,s.rescued,s.improved,s.pending.length],[47,73,26,24,23])
  eq(s.newRescues,[[432939,1]])
  eq(s.newImprovements,[])
  eq(s.betterFrontier,[[432954,1],[433035,0]])
  eq(s.groups['post/paired/guard-late-always'].gained,5)
  eq(s.groups['follow/paired/vigor'].reused,63)
  eq(db.seat(432939,1).traces.filter(t=>t.win).map(t=>[t.rounds,t.losses]),[[11,2],[11,2]])
})
test('closest terminal metadata and orders point back to the command receipts',()=>{
  eq(db.pending.map(t=>[t.i,t.seat]),db.summary.unresolved)
  eq(db.pending.slice(0,3).map(t=>t.enemy.lord),[16,35,39])
  for(const t of db.pending){
    const {i,seat,hash}=t,r=db.seat(i,seat)
    assert.ok(r.traces.every(y=>!y.win&&closest(t,y)<=0))
    const f=db.trace(i,seat,hash).data.result
    eq([f.lordHP[1-seat],f.lordHP[seat],f.survivors[seat],f.rounds],
      [t.enemy.lord,t.own.lord,t.own.troops,t.rounds])
  }
})
test('all supplementary source aliases resolve, tampered keys or actors fail closed',()=>{
  for(const r of db.records)for(const t of r.attempts.filter(t=>!t.ref)){
    const k=r.attempts.filter(a=>a.hash===t.hash).indexOf(t)
    eq(db.trace(r.i,r.seat,t.hash,k).data.hash,t.hash)
  }
  const r=db.seat(432939,1),a=r.attempts.find(t=>t.source==='lord')
  assert.throws(()=>verifyExtra(r,{...a,link:'0'.repeat(64)}))
  assert.throws(()=>verifyExtra(r,{...a,arm:'../../other'}))
  assert.throws(()=>verifyExtra({...r,seat:2},a))
  assert.throws(()=>readLedger('f'.repeat(64)))
  assert.throws(()=>db.trace(432939,1,a.hash,-1))
})
