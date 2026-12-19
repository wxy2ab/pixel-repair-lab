import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {label,location} from './mistvale-evolution-reactive-source.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {core,home} from './mistvale-evolution-campaign-trials.mjs'
import {controls} from './mistvale-evolution-campaign-control.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {frozenGate} from './mistvale-evolution-campaign-freeze.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const dir=join(home,'comparison'),tag='campaign-comparison/'
const file=t=>join(dir,'games',t.i+'-'+t.seat+'.json.gz')
const metrics=g=>({hash:g.hash,win:g.win,timeout:g.result.reason==='timeout'})
function setup(worker){
  const gate=frozenGate(),panel=controls({worker})
  const config={panel:panel.key,model:gate.key,
    source:version(['comparison','stats','control','panel'].map(n=>'mistvale-evolution-campaign-'+n+'.mjs'))}
  return {panel,config,key:digest(config),model:gate.model}
}
function decide(model){
  return selectPolicy(model,shared(model.shared))
}
export function compareEvidence(task,bundle,model,candidate){
  const {base,shared:old,proof}=bundle
  const policy=decide(model)
  const switchAt=base.menus.findIndex(m=>policy(m.kind,m.plans)!==0)
  const chosen=switchAt>=0?old:base
  assert.equal(chosen.hash,candidate.hash,'First disagreement did not determine the trajectory')
  assert.equal(traceHash(candidate.trace),candidate.hash)
  assert.equal(candidate.hash===base.hash||candidate.hash===old.hash,true)
  assert.equal(candidate.terrain,proof.row.terrain)
  assert.equal(candidate.combat,base.combat)
  assert.equal(candidate.win,candidate.result.winner===task.seat)
  assert.equal(candidate.win,chosen.win)
  assert.deepEqual(candidate.result,chosen.result)
  return {...task,switchAt,actions:candidate.trace.length,
    results:{base:metrics(base),shared:metrics(old),learned:metrics(candidate)}}
}
if(workerData?.startsWith?.(tag)){
  const {panel,key,model}=setup(true)
  assert.equal(workerData,tag+key)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,task=>{
    const bundle=panel.load(task)
    const {hash,result,trace,win,terrain,combat}=playRules(bundle.proof,0,decide(model))
    const data=JSON.parse(JSON.stringify({hash,result,trace,win,terrain,combat}))
    compareEvidence(task,bundle,model,data)
    assert.ok(!existsSync(file(task)))
    compress(file(task),{data,hash:digest([key,task,bundle.hash,data])})
    return data.trace.length
  })
}

export async function compare({threads=9,verify=false}={}){
  const {config,panel,key,model}=setup(false)
  const book=read(join(home,'control','summary.json'))
  assert.equal(book.key,panel.key)
  assert.deepEqual(book.games.map(g=>g.task),panel.tasks)
  assert.equal(panel.tasks.length,72)
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    const pending=panel.tasks.filter(t=>!existsSync(file(t))).sort((a,b)=>b.players-a.players)
    if(pending.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag+key,pending,null,threads)
    }
    const rows=panel.tasks.map((task,k)=>{
      const bundle=panel.load(task),{data,hash}=packed(file(task))
      assert.equal(bundle.hash,book.games[k].hash)
      assert.equal(hash,digest([key,task,bundle.hash,data]))
      return {...compareEvidence(task,bundle,model,data),hash}
    })
    const stats=report(rows,['base','shared','learned'])
    const summary={key,actions:rows.reduce((n,t)=>n+t.actions,0),active:rows.filter(t=>t.switchAt>=0).length,...stats}
    write(dir,'summary',{...summary,rows},verify)
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  const {all,byPlayers,active,actions}=await compare(v)
  console.log(JSON.stringify({active,actions,all,byPlayers:Object.fromEntries(
    Object.entries(byPlayers).map(([n,g])=>[n,g.arms]))}))
}
