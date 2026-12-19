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
import {opening,prior,prefix} from './mistvale-evolution-inlet-finish-origin.mjs'

import {observer} from './mistvale-evolution-cairn-public.mjs'
import {home,opponent} from './mistvale-evolution-tideline-base.mjs'
import {environment} from './mistvale-evolution-jobs.mjs'
export function benchmark(url,choices,finish){
const revision=version([...sources(url.pathname.split('/').at(-1))])
const tag='tandem/'+revision
function setup(){
  const root=join(home,'../inlet-march',prior),p=get(root,'plan'),rows=get(root,'rows')
  assert.deepEqual([digest(p),p.split,p.engine,p.opponent,digest(rows)],
    [prior,'search',environment(),opponent,'0c7bbab5620e5804581f82fa76ad14ceb7807d6dcbb165ebab3809cbe6302974'])
  const {map,seat,combat,menu}=p.tasks.find(t=>t.map.i===3860&&t.seat===2),entry=menu[0]
  const a=rows.find(t=>t.i===map.i&&t.seat===seat).paid[0],b=verified(root,prior,map,seat,a.arm)
  assert.deepEqual([b.link,b.one.data.combat,entry.q,a.prior,map.config.fog],[a.link,combat,a.q,entry.old.link,'off'])
  const riskDir=join(home,'../cairn/fit',p.risk),risk=get(riskDir,'model')
  assert.equal(digest(risk),get(riskDir,'summary').model)
  const cut=b.one.data.trace.findIndex(([k,,a])=>k===seat&&a.kind==='move')
  const origin='f6805813a76236ecfa7b73629d0334d3b663e9c7c00b2c41aa45d060523cf577',last=join(home,'../inlet-bridge-surge-v2-transfer',origin)
  const former=get(last,'rows')
  assert.deepEqual([digest(get(last,'plan')),digest(former)],[origin,get(last,'summary').hash])
  const triggers=former.map(r=>({arm:r.arm,after:r.q.after,immediate:!!r.q.immediate,firstKill:r.report.own.find(e=>e.removed).offset+1,
    firstSurge:(r.actions.find(t=>t.stage==='command/surge')?.offset+1)||null,commands:r.changes,link:r.link}))
  const plan={revision,origin,triggers,parent:prior,arm:a.arm,source:b.link,cut,prefix:digest(b.one.data.trace.slice(0,cut)),
    map,seat,combat,entry,choices,split:'search',sight:'protectedView',opponent,risk:p.risk}
  const key=digest(plan),dir=join(home,'../inlet-tandem-stock',key)
  return {key,dir,plan,ref:{archive:b},risk}
}
if(!isMainThread&&workerData===tag){
  const M=native(),{key,dir,plan,risk,ref}=setup()
  installKnownForts(M)
  let mask=protectedView(M)
  batch(url,tag,null,({j,verify})=>{
    const {map,seat,entry,cut}=plan,q=choices[j],arm=q.name
    const drive=(P,ctx,base,note)=>finish(P,ctx,base,sink=>opening(P,sink,base,note,risk,entry),q)
    const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,drive,verify,false)
    const d=one.data,report=metrics(M,map,d,seat,arm),result=terminal(d,seat)
    assert.deepEqual([digest(d.trace.slice(0,cut)),d.combat,d.repairs,receipt.n,receipt.hash,report.hash],
      [plan.prefix,plan.combat,[],d.trace.length,d.hash,result.hash])
    const interventions=one.orders[seat].filter(t=>['command/provision','command/surge','command/tandem'].includes(t.stage))
    for(const {offset,round,action} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
    assert.ok(interventions.every(t=>t.offset>=cut))
    const common=prefix(ref.archive.one.data.trace,d.trace)
    const split=d.trace[common]??null
    assert.ok(!split||split[0]===seat)
    if(result.win){
      assert.equal(digest(game(M,mask,map,seat,drive)),digest(one))
      mask.close()
      const control=observer(M)
      try{assert.equal(digest(game(M,control,map,seat,drive)),digest(one))}
      finally{control.close();mask=protectedView(M)}
    }
    return {i:map.i,index:map.index,seat,key,arm,q,prior:plan.source,link,result,report,cut,prefix:plan.prefix,common,split,
      interventions,legacyIdentical:result.win||null,full:digest(one),changed:result.hash!==ref.archive.one.data.hash,file:key+'/games/'+[map.i,seat,arm].join('-')+'.json.gz'}
  })
}
return async function run(verify=false){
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
}
