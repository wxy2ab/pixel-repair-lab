// Estimate a deployable accept/defer rule on the archived response panel.
// The extrapolation is only exact until the first edit, after which it
// follows the corresponding tested program without another route switch.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as fit,loadFrozen} from './mistvale-evolution-horizon-fit.mjs'
import {setup,block} from './mistvale-evolution-horizon-games.mjs'
import {fitOffers,decide,timeline} from './mistvale-evolution-horizon-offer.mjs'

const revision=version([import.meta.url,'mistvale-evolution-horizon-offer.mjs'])
export const dir=join(fit,'offers',revision)
const start=12

export function analyze(trials){
  const summary={seats:trials.length}
  for(const k of ['keep','active','hire','offer']){
    const wins=trials.filter(t=>t[k]).length
    const gained=trials.filter(t=>t.offer&&!t[k]).length
    const lost=trials.filter(t=>!t.offer&&t[k]).length
    summary[k]={wins,gained,lost}
  }
  summary.picks=Object.fromEntries([...Map.groupBy(trials,t=>t.arm)].map(([k,a])=>[k,a.length]))
  summary.delayed=trials.filter(t=>t.passed&&t.arm!=='keep').length
  return summary
}

export async function train({count=24,verify=false,follow=false}={}){
  assert.ok(Number.isSafeInteger(count)&&count>0&&count<=24)
  const env=setup(true),history=[],tested=[],terrains=new Set()
  const plan={revision,source:env.key,start}
  write(dir,'plan',plan,verify)
  let prev=digest(plan)
  for(let j=0;j<=count;j++){
    const spec=fitOffers(history)
    const checkpoint={prev,j,spec,terrains:[...terrains]}
    write(dir,'before-'+j,checkpoint,verify)
    if(j===count)break
    const file=join(fit,'through-'+j+'.json')
    while(follow&&!verify&&!existsSync(file))await delay(10000)
    const audit=read(file),{summary}=loadFrozen(j),book=block(j,env)
    assert.deepEqual(summary.terrains,checkpoint.terrains)
    assert.equal(digest(summary),audit.frozen)
    assert.equal(audit.batch,book.hash)
    const rows=book.rows.map((row,i)=>{
      const {id,seat,terrain,original,results}=row
      assert.ok(!terrains.has(terrain))
      const t=audit.trials[i]
      assert.deepEqual([id,seat,original],[t.id,t.seat,t.original])
      const prediction=decide(spec,timeline(row))
      const outcome=prediction.arm==='keep'?original:results[prediction.arm]
      return {id,seat,...prediction,hash:outcome.hash,keep:original.win,hire:results.hire.win,
        active:t.outcomes.active.win,offer:outcome.win}
    })
    if(j>=start)tested.push(...rows)
    const record={checkpoint:digest(checkpoint),batch:digest(audit),j,rows,
      phase:j<start?'warmup':'test',test:analyze(tested)}
    write(dir,'through-'+j,record,verify)
    console.log(JSON.stringify({j,...record.test}))
    history.push(...book.rows)
    for(const row of book.rows)terrains.add(row.terrain)
    prev=digest(record)
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  if(v.count)v.count=Number(v.count)
  await train(v)
}
