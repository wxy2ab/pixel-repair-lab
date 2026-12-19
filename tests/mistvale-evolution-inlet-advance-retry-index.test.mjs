import test from 'node:test'
import assert from 'node:assert/strict'
import {readIndex,identity,gameFile,replay} from '../scripts/mistvale-evolution-inlet-advance-retry-index.mjs'

const key='4555800dffd73bca0c9482c3a61d843bc09ce2572caab19c2f63ebe2206ac397'
const {summary,records,samples,pairs,seat,trace}=readIndex(key)
const n=(xs,f)=>xs.filter(f).length
const slot=t=>[t.i,t.seat]
const id=t=>slot(t).join('/')
const groups=(xs,f)=>new Set(xs.map(f))
const win=(r,j)=>r.traces.find(t=>t.hash===r.attempts[j].hash).win
const better=(a,b)=>a.win&&b.win&&a.rounds<=b.rounds&&a.losses<=b.losses&&(a.rounds<b.rounds||a.losses<b.losses)

test('Both cohorts keep the two physical seats and the same rule strata on different terrain',()=>{
  assert.equal(records.length,192)
  assert.equal(groups(records,t=>t.map.terrain).size,96)
  assert.equal(groups(records,t=>t.map.config.seed).size,96)
  const strata=Map.groupBy(records,r=>r.stratum)
  assert.equal(strata.size,48)
  for(const rows of strata.values()){
    assert.deepEqual(rows.map(t=>[t.panel,t.seat]),[[0,0],[0,1],[1,0],[1,1]])
    assert.equal(groups(rows,t=>JSON.stringify({...t.map.config,seed:0})).size,1)
    assert.equal(groups(rows,t=>t.map.terrain).size,2)
  }
})

test('A trajectory receives unit total weight across all sources for one seat',()=>{
  const attempts=records.flatMap(t=>t.attempts)
  assert.deepEqual([attempts.length,groups(attempts,t=>t.link).size,samples.length],[1251,1073,899])
  assert.equal(samples.reduce((s,t)=>s+t.sources.length,0),attempts.length)
  assert.equal(attempts.reduce((s,t)=>s+t.weight,0),samples.length)
  assert.equal(n(samples,t=>t.added),255)
  const both=samples.filter(t=>{
    const streams=t.sources.map(j=>seat(t.i,t.seat).attempts[j].stream)
    return streams.includes('retry')&&streams.includes('pilot')
  })
  assert.deepEqual([both.length,n(both,t=>t.added)],[24,19])
  const q=both.find(t=>t.added&&t.label.win)
  const r=seat(q.i,q.seat)
  const indices=['retry','pilot'].map(k=>q.sources.findIndex(j=>r.attempts[j].stream===k))
  assert.deepEqual(trace(q.id,indices[0]).data.trace,trace(q.id,indices[1]).data.trace)
  const a=records[0],b=records[1]
  assert.equal(a.traces[0].hash,b.traces[0].hash)
  assert.notEqual(identity(a.i,0,a.traces[0].hash),identity(a.i,1,b.traces[0].hash))
})

test('Outcome-selected retries and public matched decisions stay separate',()=>{
  const retry=pairs.filter(p=>!p.playerEligible),wave=pairs.filter(p=>p.playerEligible)
  assert.deepEqual([retry.length,wave.length,groups(pairs,id).size],[70,91,136])
  assert.equal(n(retry,t=>groups(wave,id).has(id(t))),25)
  for(const p of pairs){
    const r=seat(p.i,p.seat)
    assert.equal(p.playerEligible,p.cohort==='matched-wave')
    if(!p.playerEligible)assert.deepEqual(r.previousFrontier,[])
    assert.equal(groups(p.choices,t=>t.offset).size,p.playerEligible?1:2)
    for(const q of p.choices){
      const a=r.attempts[q.attempt]
      assert.deepEqual([a.ref.arm,a.round,a.offset],[q.arm,q.x.round,q.offset])
      assert.equal(Object.keys(q.x).length,80)
      assert.ok(Object.values(q.x).every(Number.isFinite))
      assert.doesNotMatch(JSON.stringify(q.x),/"(?:winner|hash|trace|losses|seed|results|retry|control|base)":/)
    }
  }
  assert.equal(n(wave,t=>seat(t.i,t.seat).attempts[t.control].ref.actor===null),82)
  assert.equal(n(wave,t=>win(seat(t.i,t.seat),t.control)),66)
  for(const [arm,expected] of [['together',61],['sprint',59]])
    assert.equal(n(wave,t=>win(seat(t.i,t.seat),t.choices.find(q=>q.arm===arm).attempt)),expected)
})

test('Rescues count once per seat and strict improvements do not trade lives for rounds',()=>{
  const rescues=records.filter(r=>!r.previousFrontier.length&&r.traces.some(y=>y.win))
  assert.deepEqual(rescues.map(slot),summary.rescued)
  assert.deepEqual([summary.onlyRetry.length,summary.onlyPilot.length,summary.both.length],[10,2,6])
  const fresh=records.filter(r=>{
    const first=r.traces[0]
    const before=r.traces.slice(0,n(r.attempts.slice(0,r.originalCount),t=>t.weight))
    return !before.some(y=>better(y,first))&&r.traces.some(y=>better(y,first))
  })
  assert.deepEqual(fresh.map(slot),summary.improved)
  assert.deepEqual([rescues.length,fresh.length,summary.betterFrontier.length,summary.unresolved.length],[18,13,15,52])
  assert.equal(groups(records.filter(r=>r.frontier.length),t=>t.i).size,96)
})

test('Reject unrelated paths, wrong seats, foreign seeds and tampered replay links',()=>{
  const r=records[0],t=r.attempts[0]
  for(const dir of ['../outside','unknown/a','outlook-retry/'+('0'.repeat(64))+'/seat-1',t.ref.dir+'/../other'])
    assert.throws(()=>gameFile(r,{ref:{...t.ref,dir}}))
  assert.throws(()=>gameFile(r,{ref:{...t.ref,actor:1}}))
  assert.throws(()=>gameFile({...r,map:{...r.map,config:{...r.map.config,seed:0x80000000}}},t),/SEARCH/)
  assert.throws(()=>replay(r,{...t,link:'0'.repeat(64)}))
  assert.throws(()=>readIndex('0'.repeat(64)))
})
