import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {width} from './mistvale-evolution-inlet-splice-student.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

// Keep the discovery match for the audit only. A win found in a search
// selected for winning has a different distribution from a new rollout.
export function assess(i,seat,v,pairs,draws){
  assert.ok(v.length===width&&v.every(Number.isFinite))
  assert.ok(Number.isSafeInteger(draws)&&draws>0&&pairs.length===draws+1)
  assert.equal(new Set(pairs.map(t=>t.seed)).size,pairs.length)
  for(const p of pairs){
    assert.ok(Number.isInteger(p.seed)&&p.seed>=0&&p.seed<=0xffffffff)
    for(const t of [p.b,p.y]){
      assert.ok(t&&t.win===(t.winner===seat)&&typeof t.timeout==='boolean')
      assert.ok(!t.timeout||!t.win)
      assert.ok([t.rounds,t.actions,t.losses].every(x=>Number.isSafeInteger(x)&&x>=0)&&t.rounds&&t.actions)
    }
  }
  const [initial,...fresh]=pairs
  const flip=t=>+t.y.win-(+t.b.win)
  const won=fresh.filter(t=>flip(t)>0).length,lost=fresh.filter(t=>flip(t)<0).length
  const quality=fresh.reduce((s,{b,y})=>s+(b.win&&y.win?+improves(b,y)-(+improves(y,b)):0),0)
  return {i,seat,v,original:flip(initial),draws,won,lost,delta:(won-lost)/draws,quality:quality/draws}
}
export function fit(rows){
  const groups=Map.groupBy(rows,r=>r.i)
  const inputs=rows.map(r=>({...r,w:1/groups.get(r.i).length}))
  // The two targets differ: downside in live play, vs. a potentially
  // useful outcome (even if risky) worth more simulation in search.
  const [live,explore]=ridge(inputs,20,r=>[r.delta+.08*r.quality,
    (r.won+r.lost)/r.draws])
  return {live:{weights:live,margin:.06},explore,maps:groups.size}
}
