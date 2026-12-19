// Chronological rehearsal and forward collection. Only frozen training
// panels are eligible. Both learners are proposed before the next panel,
// scored jointly on that panel and then updated with its resolved offers.
// This loop never edits an arena model or a published browser release.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {panel} from './mistvale-evolution-routing-games.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'
import {trials as now} from './mistvale-evolution-joint-student-games.mjs'
import {trials as defer} from './mistvale-evolution-entry-games.mjs'
import {repeats} from './mistvale-evolution-entry-repeats.mjs'
import {samples,collect,dir as dataDir} from './mistvale-evolution-entry-data.mjs'
import {example} from './mistvale-evolution-entry-fit.mjs'

const revision=version([import.meta.url,...['entry-games','entry-data','entry-fit','entry-repeats',
  'entry-policy','rendezvous-learn','rendezvous-zones'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/entry-cycle',revision)

// A win from an incumbent loss has search value even if the new action
// would lose on other seeds. Executing live must account for both signs.
export function targets(row,arm){
  const option=example(row,arm)
  const [net,up,down]=option.y
  return {key:row.key,x:row.input,search:[up,down,net],policy:[net,up,down]}
}
export function propose(rows,stage,stale){
  const active=rows.filter(t=>t.input)
  assert.ok(active.length)
  const strategy=['balanced','avoidLoss','explore'][stale%3]
  const leaf={balanced:16,avoidLoss:28,explore:9}[strategy]
  const margin={balanced:0,avoidLoss:.025,explore:0}[strategy]
  const caution={balanced:.1,avoidLoss:.5,explore:0}[strategy]
  const train=(samples,field,arm)=>fit(samples.map(t=>({key:t.key,x:t.x,y:t[field]})),
    {trees:40,leaf,draws:32,depth:7,seed:577*stage+arm+Number(field==='policy')*1000})
  const arms=[1,2].map(arm=>{
    const labels=active.map(r=>targets(r,arm))
    return {search:train(labels,'search',arm),policy:train(labels,'policy',arm)}
  })
  return {stage,strategy,margin,caution,arms}
}
export function act(model,x){
  if(!x)return {search:0,live:0}
  if(!model)return {search:1,live:0}
  const [a,b]=model.arms.map(t=>value(t.search,x)[0])
  const search=b>a?2:1
  const [net,,harm]=value(model.arms[search-1].policy,x)
  const live=2*net-1-model.caution*harm>model.margin?search:0
  return {search,live}
}
export function outcomes(rows,candidate){
  const picks=rows.map(r=>act(candidate,r.input))
  const shifted={tried:0,live:0,covered:0}
  let live=0,covered=0,timeouts=0,base=0,added=0,lost=0
  for(const [i,r] of rows.entries()){
    const a=picks[i],g=r.games[0]
    base+=+g[0].win
    live+=+g[a.live].win
    timeouts+=+g[a.live].timeout
    covered+=+(g[0].win||g[a.search].win)
    added+=+(!g[0].win&&g[a.live].win)
    lost+=+(g[0].win&&!g[a.live].win)
    for(const t of r.games.slice(1)){
      shifted.tried++
      shifted.live+=+t[a.live].win
      shifted.covered+=+(t[0].win||t[a.search].win)
    }
  }
  return {base,live,covered,timeouts,added,lost,shifted,picks}
}
export function assess(incumbent,trial){
  const coverage=trial.covered-incumbent.covered
  const wins=trial.live-incumbent.live
  const timeouts=trial.timeouts-incumbent.timeouts
  const accept=coverage>=0&&wins>=0&&timeouts<=0&&(coverage+wins>0)
  const actions=trial.picks.filter((p,j)=>p.live!==incumbent.picks[j].live||
    p.search!==incumbent.picks[j].search).length
  const reason=accept?'paired-improvement':!actions?'same-decisions':wins<0?'live-regression':
    coverage<0?'fewer-solutions':timeouts>0?'timeout-regression':'no-gain'
  return {coverage,wins,timeouts,actions,accept,reason}
}
async function gather(index,threads){
  const group='search-'+index
  await panel({split:'search',index,threads})
  await now.run({group,mode:'student',threads})
  await defer.run({group,mode:'defer',threads})
  await repeats({index,threads})
  await collect(index)
}
export async function cycle({until=2,threads=3,verify=false}={}){
  assert.ok(Number.isSafeInteger(until)&&until>=0&&until<16384)
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=8)
  const release=verify?()=>{}:lock(dir)
  let prior=null,parent=null,stale=0
  const rows=[],maps=new Set(),progress=[]
  try{
    for(let i=0;i<=until;i++){
      const folder=join(dir,'stage-'+i)
      const locked=verify||existsSync(join(folder,'summary.json'))
      const model=i?propose(rows,i,stale):null
      const plan={revision,index:i,parent,stale,source:digest(rows),trained:rows.length,
        model:digest(model),incumbent:digest(prior)}
      write(folder,'plan',plan,locked)
      write(folder,'candidate',{model},locked)
      const data=join(dataDir,'search-'+i,'summary.json')
      if(!locked&&!existsSync(data))await gather(i,threads)
      const incoming=samples(i)
      const terrain=new Set(incoming.rows.map(r=>r.key))
      assert.equal(terrain.size,36)
      for(const t of terrain){assert.ok(!maps.has(t));maps.add(t)}
      const left=outcomes(incoming.rows,prior),right=outcomes(incoming.rows,model)
      const evaluation=assess(left,right)
      if(i>0){
        if(evaluation.accept){prior=model;stale=0}
        else stale++
      }
      const status={plan:digest(plan),source:incoming.summary,stage:i,stale,
        left,right,evaluation,selected:digest(prior),next:stale%3}
      parent=digest(status)
      write(folder,'selected',{model:prior},locked)
      write(folder,'summary',{...status,key:parent},locked)
      rows.push(...incoming.rows)
      progress.push({i,parent,strategy:model?.strategy,old:[left.live,left.covered,left.timeouts],
        proposed:[right.live,right.covered,right.timeouts],stale,...evaluation})
      console.log(JSON.stringify(progress.at(-1)))
    }
    return {progress,dir}
  }finally{release()}
}
if(import.meta.main){
  const {values:o}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  await cycle({...o,until:Number(o.until??2),threads:Number(o.threads??3)})
}
