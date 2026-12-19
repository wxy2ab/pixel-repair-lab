import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readIndex,checkMap,replayPath,replay,samplesFor} from '../scripts/mistvale-evolution-inlet-bastion-index.mjs'

const key='e804783b80764550e0a060b8792f901601ba1fa6970e29ad9c3e5d5afcb124d9'
const db=readIndex(1,key)
const eq=assert.deepEqual

test('fixed first joint SEARCH block, seat-level deduplication and strict improvements',()=>{
  eq(db.plan.split,'search')
  eq(db.summary.total,{maps:8,seats:16,attempts:115,files:107,unique:103,wins:53,original:7,solved:12,rescued:5,improved:5})
  eq(db.summary.unresolved,[[432906,0],[432909,1],[432915,1],[432921,0]])
  eq(db.samples.length,new Set(db.samples.map(t=>t.id)).size)
  for(const t of db.samples){
    const r=db.seat(t.i,t.seat)
    eq(t.id,[r.i,r.seat,t.label.hash].join('/'))
    eq(t.sources.map(j=>r.attempts[j].weight),t.sources.map((_,k)=>Number(k===0)))
    eq(t.frontier,r.frontier.includes(t.label.hash))
  }
  eq(db.records.filter(r=>r.seat===0).every(r=>r.traces[0].hash===db.seat(r.i,1).traces[0].hash),true)
  eq(db.records.filter(r=>r.improved).every(r=>r.original&&r.traces.some(t=>t.win&&
    t.losses<=r.traces[0].losses&&t.rounds<=r.traces[0].rounds&&
    (t.losses<r.traces[0].losses||t.rounds<r.traces[0].rounds))),true)
})

test('raw receipt for every source, public paired prefixes and winner-only edits',()=>{
  const games=new Map()
  for(const t of db.samples){
    for(const [k,j] of t.sources.entries()){
      const g=db.trace(t.id,k)
      eq([g.data.hash,g.data.repairs,g.data.trace.length],[t.label.hash,[],t.label.actions])
      games.set(db.seat(t.i,t.seat).attempts[j],g)
    }
  }
  eq(games.size,115)
  eq([db.pairs.length,db.pairs.filter(p=>p.stream==='cover').length,db.routes.length],[21,16,13])
  for(const p of db.pairs){
    const {attempts:a}=db.seat(p.i,p.seat),control=games.get(a[p.control])
    eq(p.cohort,db.plan.selection[p.stream])
    eq([p.x.round,p.x.secondSeat,p.choices.length],[p.round,p.seat,4])
    for(const {attempt,arm} of p.choices){
      const g=games.get(a[attempt])
      eq([a[attempt].cohort,a[attempt].arm],['paired',arm])
      eq(g.data.trace.slice(0,p.offset),control.data.trace.slice(0,p.offset))
      assert.ok(g.observations.some(e=>e.offset===p.offset&&e.value.arm===arm&&
        JSON.stringify(e.value.x)===JSON.stringify(p.x)))
    }
  }
  for(const r of db.routes){
    eq([r.cohort,r.job.y.win],['winner-selected',true])
    const {attempts:a}=db.seat(r.i,r.seat)
    let link=r.job.link
    for(const j of r.attempts){
      const t=a[j],before=games.get(a.find(z=>z.link===link)),after=games.get(t)
      eq([t.cohort,t.from,t.before.win,t.confirmed],['winner-selected',link,true,t.accepted])
      eq(before.data.trace.slice(0,t.point.offset),after.data.trace.slice(0,t.point.offset))
      eq(after.data.trace[t.point.offset],[r.seat,t.point.round,t.action])
      if(t.accepted)link=t.link
    }
    eq(r.link,link)
  }
})

test('reject invalid boundaries, sources, hashes and duplicate weights',()=>{
  assert.throws(()=>readIndex(1,'0'.repeat(64)))
  for(const n of [0,1.5,7])assert.throws(()=>readIndex(n))
  const r=db.records[0],t=r.attempts[0],m=structuredClone(r.map)
  m.config.seed=0x80000000
  assert.throws(()=>checkMap(m))
  for(const bad of [{actor:r.seat},{arm:'../other'},{stream:'unknown'},{key:'?'}])
    assert.throws(()=>replayPath(r,{ref:{...t.ref,...bad}}))
  assert.throws(()=>replay(r,{...t,link:'0'.repeat(64)}))
  assert.throws(()=>db.trace(db.samples[0].id,-1))
  assert.throws(()=>db.trace(db.samples[0].id,db.samples[0].sources.length))
  assert.throws(()=>db.seat(-1,0))
  const copy=structuredClone(db.records)
  copy.flatMap(r=>r.attempts).find(t=>!t.weight).weight=1
  assert.throws(()=>samplesFor(copy))
})

test('appended block preserves earlier samples and follows each accepted parent',()=>{
  const next=readIndex(2,'de1c13f14150b53b94aed1d37035def59e040996348889d3d4c2b5ec6f8b3b7e')
  eq(next.samples.slice(0,db.samples.length),db.samples)
  eq(next.blocks[0].key,key)
  eq(next.summary.total,{maps:16,seats:32,attempts:250,files:234,unique:216,wins:109,original:15,solved:25,rescued:10,improved:10})
  const hits=next.routes.filter(r=>r.hits)
  eq(hits.map(r=>[r.i,r.seat,r.job.y.rounds,r.job.y.losses,r.best.rounds,r.best.losses]),
    [[432933,1,10,4,10,3],[432942,0,21,18,18,14]])
  for(const r of hits){
    const seat=next.seat(r.i,r.seat)
    let parent=r.job
    for(const j of r.attempts){
      const t=seat.attempts[j]
      eq([t.from,t.before,t.confirmed],[parent.link,parent.y,t.accepted])
      const before=next.trace([r.i,r.seat,t.before.hash].join('/'))
      const after=next.trace([r.i,r.seat,t.hash].join('/'))
      eq(before.data.trace.slice(0,t.point.offset),after.data.trace.slice(0,t.point.offset))
      if(t.accepted)parent={link:t.link,y:seat.traces.find(y=>y.hash===t.hash)}
    }
    eq([r.best,r.link],[parent.y,parent.link])
  }
})
