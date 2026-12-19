import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version,compress,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'


import {home,sample,play} from './mistvale-evolution-inlet-panel.mjs'
import {fit} from './mistvale-evolution-inlet-fit.mjs'
import {choose} from './mistvale-evolution-inlet-model.mjs'
import {attempt,assess} from './mistvale-evolution-inlet-learn.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-live.mjs')]),tag='inlet-live/'+revision
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  let plan
  batch(url,tag,null,({key,dir,j,verify,again})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision,plan.split],[key,revision,'search'])
    }
    const {i,seat,base,combat}=plan.tasks[j],map=plan.maps.find(t=>t.i===i)
    const {players,index}=map,results={base},links={}
    let gate
    function run(arm){
      if(results[arm])return results[arm]
      const trial=play(M,mask,dir,key,map,seat,arm,plan.player,()=>arm,verify,again)
      assert.equal(trial.combat,combat)
      if(arm==='prior')gate=trial.gate
      else assert.deepEqual(trial.gate,gate)
      links[arm]=trial.link
      return results[arm]=trial.r
    }
    const prior=run('prior')
    let dynamic,fixed
    const pick=gate?choose(plan.model,gate.x):'prior'
    if(gate){
      dynamic=attempt(plan.search,gate.x,prior,run)
      fixed=attempt(plan.search,gate.x,prior,run,true)
    }
    results.selected=run(pick)
    return {index,i,seat,players,results,links,gate,dynamic,fixed,pick}
  })
}
if(import.meta.main&&isMainThread){
  const {plan:source}=sample(175,180)
  const {model,search,key:trained}=fit(174,true)
  const plan={...source,revision,model,search,trained,budget:'two per trigger, exact matches shared'}
  const key=digest(plan),dir=join(home,'live',key)
  const again=process.argv.includes('--rerun'),closed=again||process.argv.includes('--verify')||existsSync(join(dir,'summary.json'))
  const done=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.tasks.map((_,j)=>({key,dir,j,verify:closed,again}))
    console.log(JSON.stringify({key,trained,n:jobs.length}))
    const rows=await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||5))
    const active=rows.filter(t=>t.gate)
    const csv=[['batch','map','players','seat','prior','picked','win','first','second','improved','fixed1','fixed2','fixedGain']]
    for(const t of active)csv.push([t.index,t.i,t.players,t.seat,+t.results.prior.win,t.pick,+t.results.selected.win,
      ...t.dynamic.log.map(x=>x.arm),+t.dynamic.improved,...t.fixed.log.map(x=>x.arm),+t.fixed.improved])
    const summary={key,hash:digest(rows),active:active.length,order:assess(active),games:rows.reduce((n,t)=>n+Object.keys(t.links).length,0),
      csv:table(dir,'choices',csv,closed),...report(rows,['base','prior','selected'])}
    write(dir,'rows',rows,closed);write(dir,'summary',summary,closed)
    console.log(JSON.stringify({key,order:summary.order,games:summary.games,all:summary.all.arms}))
  }finally{done()}
}
