import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {arms} from './mistvale-evolution-relay-policy.mjs'
import {study,home} from './mistvale-evolution-relay-games.mjs'
import {distribution} from './mistvale-evolution-relay-stats.mjs'

export async function panel({group='45',threads=9,verify=false}={}){
  const db=await study(group,{threads,verify}),dir=join(home,'panel',group)
  const unlock=verify?()=>{}:lock(dir)
  try{
    const config={group,source:version([import.meta.url,'mistvale-evolution-relay-stats.mjs']),
      key:db.key,tasks:db.tasks,arms}
    write(dir,'config',config,verify)
    const jobs=db.tasks.flatMap((_,i)=>arms.map(base=>db.job(i,{base})))
    const rows=await db.run(jobs,existsSync(join(dir,'summary.json')))
    const games=rows.map(({events,...t},j)=>{
      assert.equal(t.combat,rows[j-j%arms.length].combat)
      return {...t,arm:t.program.base}
    })
    const report=distribution(games)
    const summary={key:digest(config),actions:games.reduce((n,t)=>n+t.actions,0),report,games}
    write(dir,'summary',summary,verify)
    const scores=Object.fromEntries(arms.map(name=>{
      const {wins,defeats,timeouts,exclusiveWins}=report.all.arms[name]
      return [name,{wins,defeats,timeouts,exclusiveWins}]
    }))
    console.log(JSON.stringify({group,games:games.length,actions:summary.actions,scores,coverage:report.all.coverage}))
    return {key:digest(summary),rows:db.tasks.map((_,i)=>rows.slice(i*arms.length,(i+1)*arms.length)),db,report}
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{group:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  await panel(v)
}
