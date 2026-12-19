import assert from 'node:assert/strict'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {opponents} from './mistvale-evolution-sequence-river-plan.mjs'

// Physical seats share maps. Feed the full panel to evaluate so its
// bootstrap clusters every rotation of the same map as a single draw.
export function describe(rows){
  const gate=evaluate(rows)
  assert.ok(gate.maps>0&&gate.reason!=='duplicate-pair')
  const {promote:ignored,...stats}=gate
  const criteria=gate.reason==='wins'&&gate.promote
  return {...stats,criteria,triggered:rows.filter(r=>r.edits.length).length,
    changed:rows.filter(r=>r.first).length,repairs:rows.reduce((s,r)=>s+r.base.repairs+r.candidate.repairs,0)}
}
export function complete(plan,rows){
  assert.equal(rows.length,plan.pairs.length)
  for(const [j,r] of rows.entries()){
    assert.deepEqual({map:r.map,opponent:r.opponent,seat:r.seat},plan.pairs[j])
    const map=plan.maps[r.map]
    assert.equal(r.terrain,map.terrain)
    assert.equal(r.seed,map.config.seed)
    assert.equal(r.sides,map.config.sides)
  }
  const groups={}
  for(const opponent of opponents){
    const cohort=rows.filter(t=>t.opponent===opponent)
    assert.equal(cohort.length,324)
    const byPlayers={}
    for(const n of [2,3,4]){
      const set=cohort.filter(r=>r.sides===n)
      assert.equal(set.length,n*36)
      byPlayers[n]=describe(set)
      assert.equal(byPlayers[n].maps,36)
    }
    const overall=describe(cohort)
    assert.equal(overall.maps,108)
    groups[opponent]={overall,byPlayers}
  }
  return {key:digest(plan),records:digest(rows),games:2*rows.length,maps:108,groups,
    primary:'staged',metPrimary:groups.staged.overall.criteria,blind:false,promotion:false}
}
