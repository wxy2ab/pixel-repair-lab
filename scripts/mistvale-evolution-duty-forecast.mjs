// Post-game attribution only. Score one pre-move forecast against BOTH
// continuations of the same prefix. Outcomes never enter the live driver.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {clashes,nextClash} from './mistvale-evolution-rendezvous-labels.mjs'
import {mainCluster} from './mistvale-evolution-rendezvous-clusters.mjs'
import {errors} from './mistvale-evolution-rendezvous-learn.mjs'
import {trials} from './mistvale-evolution-duty-first-games.mjs'

export function evaluate(events,seat,players,e){
  const contact=mainCluster(events,seat)
  const actual=contact&&nextClash([contact],seat,e.offset,e.round,5)
  if(!actual)return {actual:null,rank:0,enemy:false,near:false}
  const test=e.forecast.zones.map(t=>errors(t,actual,seat,players))
  return {actual,rank:1+test.findIndex(t=>t.hit),enemy:test[0].correct,
    near:Math.abs(e.x.step-actual.step)<=1}
}
function stats(rows){
  const count=f=>rows.filter(f).length
  function quality(k){
    return {withinFive:count(t=>t[k].actual),enemy:count(t=>t[k].enemy),
      primary:count(t=>t[k].rank===1),any:count(t=>t[k].rank>0),
      timing:count(t=>t[k].rank===1&&t[k].near)}
  }
  const changes=xs=>({n:xs.length,gained:xs.filter(t=>t.gained).length,lost:xs.filter(t=>t.lost).length})
  const split=key=>Object.fromEntries(Object.entries(Object.groupBy(rows,key)).map(([k,xs])=>[k,changes(xs)]))
  return {seats:rows.length,control:quality('control'),first:quality('first'),
    primaryLost:count(t=>t.control.rank===1&&t.first.rank!==1),
    primaryGained:count(t=>t.control.rank!==1&&t.first.rank===1),
    byControl:split(t=>t.control.rank===1?'primary':t.control.rank?'other':'miss'),
    byFirst:split(t=>t.first.rank===1?'primary':t.first.rank?'other':'miss')}
}
export function audit(verify=false){
  const M=runtime(),remove=installKnownForts(M),rows=[],sources=[]
  try{
    for(const group of ['hard','dev-15','dev-16']){
      const db=trials.readTrial(group,'first')
      sources.push(digest(db.summary))
      for(const job of db.jobs){
        const {row,data}=trials.unpack(job)
        assert.deepEqual(row,db.rows[job.j])
        const {id,i,seat,players,results}=row,e=data.events[0]
        if(!e||e.x.step<3)continue
        assert.ok(e.forecast?.zones.length)
        const label=(trial,win)=>evaluate(clashes(M,{proof:job.proof,base:{...trial,win}}),seat,players,e)
        rows.push({group,id,i,seat,players,step:e.x.step,round:e.round,offset:e.offset,
          zones:e.forecast.zones,control:label(job.base,results.control.win),first:label(data,results.trial.win),
          gained:!results.control.win&&results.trial.win,lost:results.control.win&&!results.trial.win})
      }
    }
  }finally{remove()}
  const plan={sources,revision:version([import.meta.url,...['clusters','labels','learn'].map(
    s=>'mistvale-evolution-rendezvous-'+s+'.mjs')])}
  const key=digest(plan),folder=join(trials.dir,'forecast',key)
  const summary={key,hash:digest(rows),hard:stats(rows.filter(t=>t.group==='hard')),
    fresh:stats(rows.filter(t=>t.group!=='hard'))}
  write(folder,'plan',plan,verify)
  write(folder,'rows',rows,verify)
  write(folder,'summary',summary,verify)
  console.log(JSON.stringify(summary))
  return {folder,summary,rows}
}
if(import.meta.main)audit(process.argv.includes('--verify'))
