// All frames up to first strike, including maps without a group clash.
// Evaluate the old and new predictions against exactly the same targets.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {stats} from './mistvale-evolution-rendezvous-forecast.mjs'
import {paired} from './mistvale-evolution-rendezvous-evidence.mjs'
import {errors,frozen} from './mistvale-evolution-rendezvous-learn.mjs'
import {frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {outcomes} from './mistvale-evolution-rendezvous-outcomes.mjs'
import {dir as base,teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'

const revision=version([import.meta.url,'mistvale-evolution-rendezvous-evidence.mjs'])
export const dir=join(base,'evaluation',revision)
const hit=(r,z)=>!!r.actual&&errors(z,r.actual,r.seat,r.players).hit
function alarms(rows){
  const called=rows.filter(r=>r.prediction.chance>=.5)
  const correct=called.filter(t=>t.actual)
  const primary=called.filter(r=>hit(r,r.prediction.zones[0])).length
  const any=called.filter(r=>r.prediction.zones.some(z=>hit(r,z))).length
  return {called:called.length,correct:correct.length,primary,any,precision:correct.length/called.length,
    recall:correct.length/rows.filter(r=>r.actual).length}
}
// For the binary top-three statistic, select the first hit if present.
// This post hoc projection serves only to reuse the map bootstrap.
function anyOf(r,p){
  return {baseline:p.baseline,zones:[p.zones.find(t=>hit(r,t))??p.zones[0]]}
}
function describe(rows){
  const before=rows.map(t=>({...t,prediction:t.previous}))
  const early=rows.filter(t=>t.actual?.step>=3)
  const top3=rows.map(t=>({...t,previous:anyOf(t,t.previous),prediction:anyOf(t,t.prediction)}))
  const strict=early.filter(t=>t.first?.step>=3)
  const changed=early.filter(r=>hit(r,r.prediction.zones[0])!==hit(r,r.previous.zones[0]))
  return {prior:stats(before),team:stats(rows),alarm:{prior:alarms(before),team:alarms(rows)},
    mapsWithLead:new Set(early.map(r=>r.i)).size,firstAlsoDistant:strict.length,
    changed:changed.length,gained:changed.filter(r=>hit(r,r.prediction.zones[0])).length,
    pairedTop:paired(rows),pairedThree:paired(top3)}
}
export function run(verify=false){
  const used=new Set(frozen().plan.terrains),{seal}=teamModel(),sources=[],parts=[]
  for(let i=5;i<=13;i++){
    const group='dev-'+i,d=join(base,group),data=frames(group)
    const s=read(join(d,'summary.json')),rows=packed(join(d,'rows.json.gz'))
    assert.deepEqual(s.before,read(join(d,'predictions.json')))
    assert.equal(s.before.model,seal.model)
    assert.equal(s.before.source,digest(data.seal))
    assert.equal(s.before.data,digest(packed(join(d,'predictions.json.gz'))))
    assert.deepEqual(outcomes(data).seal,s.truth)
    assert.equal(s.data,digest(rows))
    assert.deepEqual(s.team,stats(rows))
    assert.deepEqual(s.prior,stats(rows.map(t=>({...t,prediction:t.previous}))))
    const terrains=new Set(data.rows.map(t=>t.terrain))
    assert.equal(terrains.size,36)
    for(const k of terrains){
      assert.ok(!used.has(k),'Repeated terrain')
      used.add(k)
    }
    assert.equal(new Set(rows.map(t=>t.id)).size,108)
    sources.push({group,key:digest(s)})
    parts.push(rows)
  }
  const summary={revision,sources,model:seal.model,diagnostic:describe(parts.slice(0,6).flat()),
    fresh:describe(parts.slice(6).flat()),replication:describe(parts.slice(7).flat())}
  write(dir,'summary',summary,verify)
  console.log(dir)
  for(const [set,x] of Object.entries(summary).slice(3)){
    const a=x.prior.early,b=x.team.early
    console.log(JSON.stringify({set,n:b.count,line:b.baseline.hits,prior:a.top.hits,team:b.top.hits,
      anyPrior:a.any,any:b.any,oldEta:a.etaMAE,eta:b.etaMAE,paired:x.pairedTop.vsOld,
      pairedThree:x.pairedThree.vsOld,alarm:x.alarm,unique:x.team.unique.count}))
  }
  return summary
}
if(import.meta.main)run(process.argv.includes('--verify'))
