import test from 'node:test'
import assert from 'node:assert/strict'
import {panel,json,won} from '../scripts/mistvale-v138-maps.mjs'
import {initial,verify,utility} from '../scripts/repair-mistvale-v138.mjs'
import {inspect} from '../scripts/inspect-mistvale-v138.mjs'
import {update} from '../scripts/improve-mistvale-v138.mjs'
import {replayOrders} from '../scripts/replay-mistvale-v138.mjs'

test('Backward search restores a common prefix, iterates and never sacrifices a win',()=>{
  const rows=panel('repair/1')
  const w=initial(1)
  for(const g of rows){
    verify(g,w)
    const best=g.best?g.trials[g.best-1]:g.root
    if(won({...g.root,seat:g.seat}))assert.equal(best.result.winner,g.seat)
    for(const r of g.trials)if(r.first){
      for(const a of [r.first.before,r.first.after])if(a){
        assert.equal(a[0],g.seat)
        assert.ok(a[1]>=r.round)
      }
    }
  }
  const m=inspect(rows)
  assert.ok(m.firstWinEarlierAfterLastAttempt>0)
  assert.ok(m.multipleRepairs>0)
  assert.ok(m.trials.duplicates>0)
  assert.equal(m.trials.lost,0)
  assert.equal(m.trials.trials,m.trials.accepted+m.trials.rejected)
})

test('Archived blue orders reproduce both original and improved terminal commands',()=>{
  const g=panel('repair/1').filter(t=>t.best&&t.trials[t.best-1].depth>0)
    .sort((a,b)=>a.orders.length+a.revised.length-b.orders.length-b.revised.length)[0]
  assert.ok(g)
  replayOrders(g,false)
  replayOrders(g,true)
})

test('Rejected alternatives are part of the correction and a branch cannot be silently relabelled',()=>{
  const data=panel('repair/1'),w=initial(1)
  const fit=update(1,data,w)
  assert.deepEqual(fit.weights,json('repair/model-1').weights)
  assert.notDeepEqual(fit.weights.trees,w.trees)
  const n=data.flatMap(t=>t.trials).filter(r=>r.accepted).length
  assert.ok(Object.values(fit.observations).reduce((a,b)=>a+b)>2*n)
  const t=structuredClone(data.find(t=>t.trials.length))
  t.trials[0].accepted=!t.trials[0].accepted
  assert.throws(()=>verify(t,w))
})

test('Holding an advantage at timeout cannot outrank winning, nor be fixed by surrendering',()=>{
  const v={winner:null,reason:'timeout',rounds:50,hp:[900,1],outAt:[null,null],losses:[0,0],lordHP:[50,1]}
  const t=utility(v,0,50)
  assert.ok(utility({...v,winner:0,losses:[200,0]},0,50)>t)
  assert.ok(t>utility({...v,winner:1,outAt:[10,null]},0,50))
  assert.ok(utility({...v,winner:0,rounds:31},0,50)>utility({...v,winner:0,rounds:45},0,50))
})
