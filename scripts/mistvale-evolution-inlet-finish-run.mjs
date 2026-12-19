import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {out,opening,original,prefix} from './mistvale-evolution-inlet-finish-origin.mjs'
import {finish,choices} from './mistvale-evolution-inlet-finish-policy.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-finish-run.mjs')])
const tag='finish/'+revision
export function setup(){
  const ref=original(),s=get(ref.dir,'summary'),{map,seat,combat,entry}=ref.plan
  const b=verified(ref.dir,ref.key,map,seat,'public')
  assert.deepEqual([s.public.link,s.public.identical,s.legacy.identical],[b.link,true,true])
  const cut=s.public.report.own.filter(t=>t.removed)[1].offset+1
  const plan={revision,parent:ref.key,source:s.public.link,cut,prefix:digest(b.one.data.trace.slice(0,cut)),
    map,seat,combat,entry,choices,split:'search',sight:'protectedView'}
  const key=digest(plan),dir=join(out,key)
  return {key,dir,plan,ref,risk:ref.risk}
}
if(!isMainThread&&workerData===tag){
  const M=native(),{key,dir,plan,risk,ref}=setup()
  installKnownForts(M)
  const mask=protectedView(M)
  batch(url,tag,null,({j,verify})=>{
    const {map,seat,entry,cut}=plan,q=choices[j],arm=q.name
    const drive=(P,ctx,base,note)=>finish(P,ctx,base,sink=>opening(P,sink,base,note,risk,entry),q)
    const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,drive,verify,false)
    const d=one.data,report=metrics(M,map,d,seat,arm),result=terminal(d,seat)
    assert.deepEqual([digest(d.trace.slice(0,cut)),d.combat,d.repairs,receipt.n,receipt.hash,report.hash],
      [plan.prefix,plan.combat,[],d.trace.length,d.hash,result.hash])
    const interventions=one.orders[seat].filter(t=>t.stage==='command/finish')
    for(const {offset,round,action} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
    assert.ok(interventions.every(t=>t.offset>=cut))
    const common=prefix(ref.archive.one.data.trace,d.trace)
    const split=d.trace[common]??null
    assert.ok(!split||split[0]===seat)
    if(result.win)assert.equal(digest(game(M,mask,map,seat,drive)),digest(one))
    return {i:map.i,index:map.index,seat,key,arm,q,prior:plan.source,link,result,report,cut,prefix:plan.prefix,common,split,
      interventions,changed:result.hash!==ref.archive.one.data.hash,file:key+'/games/'+[map.i,seat,arm].join('-')+'.json.gz'}
  })
}
export async function run(verify=false){
  const {key,dir,plan}=setup(),closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=choices.map((_,j)=>({j,verify:closed}))
    console.log(JSON.stringify({key,n:jobs.length}))
    const rows=await batch(url,tag,jobs,null,2)
    const summary={key,hash:digest(rows),n:rows.length,distinct:new Set(rows.map(r=>r.result.hash)).size,
      commands:rows.reduce((n,t)=>n+t.result.actions,0),changed:rows.filter(t=>t.changed).length,
      wins:rows.filter(t=>t.result.win).map(r=>r.arm)}
    write(dir,'rows',rows,closed);write(dir,'summary',summary,closed)
    for(const t of rows)console.log(t.arm,t.common,t.result.win,t.result.rounds,t.report.own.filter(e=>e.offset>=t.cut).map(t=>[t.round,t.hp,t.left]))
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
