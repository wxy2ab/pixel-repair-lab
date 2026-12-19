// Compare each arm's own first three responses. These differ from the
// common calendar in the review for the earlier formation arm.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {cycles,home} from './mistvale-evolution-circuit-relief-origin.mjs'
import {period,review} from './mistvale-evolution-circuit-relief-review.mjs'
import {setup as before} from './mistvale-evolution-circuit-relief-games.mjs'
import {run as after} from './mistvale-evolution-circuit-relief-initiative-games.mjs'

export function compare(t,r,history){
  const base=period(t.history,r.start,3),test=period(history,r.start,3)
  const paired=base.full&&test.full
  return {id:r.id,arm:r.arm,parent:t.mode,start:r.start,old:t.actual,new:r.actual,base,test,
    paired,difference:paired?test.dead-base.dead:null,
    combined:paired?test.dead+test.own-base.dead-base.own:null,rank:r.rank,turns:r.turns}
}
export function statistics(rows){
  const pairs=rows.filter(t=>t.paired)
  const sum=f=>pairs.reduce((a,t)=>a+f(t),0)
  const discordant=pairs.filter(t=>t.difference<0&&(t.rank<0||t.rank===0&&t.turns<0))
  return {n:rows.length,pairs:pairs.length,
    old:sum(t=>t.base.dead),next:sum(t=>t.test.dead),
    ownOld:sum(t=>t.base.own),ownNext:sum(t=>t.test.own),
    fewer:sum(t=>+(t.difference<0)),more:sum(t=>+(t.difference>0)),
    combinedFewer:sum(t=>+(t.combined<0)),combinedMore:sum(t=>+(t.combined>0)),
    discordant:discordant.map(t=>t.id),censored:rows.filter(t=>!t.paired).map(t=>t.id)}
}
export async function first({verify=false,audit=false}={}){
  const baseline=before({locked:true}),{dir:reviewDir,report}=await review({verify:true})
  const {db,rows,all,summary}=await after({verify:true})
  const pre=read(join(baseline.dir,'rows.json'))
  const input={revision:version([import.meta.url,'mistvale-evolution-circuit-relief-review.mjs']),
    before:digest(pre),review:report.hash,after:summary.hash}
  const key=digest(input),dir=join(home,'first',key)
  write(dir,'plan',input,verify)
  const results=pre.map(r=>compare(baseline.targets.find(t=>t.id===r.id),r,
    read(join(reviewDir,r.id+'-'+r.arm+'.json'))))
  const M=runtime(),undo=installKnownForts(M)
  try{
    for(const [i,r]of rows.entries()){
      const {job,file}=all[i],target=db.targets.find(t=>t.id===r.id)
      assert.equal(target.link,r.parent)
      const {data,log}=packed(file)
      const history=verify&&!audit?read(join(dir,r.id+'.json')):cycles(M,job,data)
      if(!verify||audit)write(dir,r.id,history,verify)
      const proposed=log.filter(e=>e.team?.length>1)
      results.push({...compare(target,r,history),trace:digest(history),joint:proposed.length,
        strikes:log.filter(e=>e.action.kind==='attack').length})
    }
  }finally{undo()}
  const stats={key,hash:digest(results),
    arms:Object.fromEntries([...Map.groupBy(results,t=>t.arm)].map(([arm,rs])=>[arm,statistics(rs)]))}
  write(dir,'rows',results,verify)
  write(dir,'summary',stats,verify)
  console.log(JSON.stringify(stats))
  return {dir,results,stats}
}
if(import.meta.main)await first({verify:process.argv.includes('--verify'),audit:process.argv.includes('--audit')})
