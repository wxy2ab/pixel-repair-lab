// Pair 3 economic settings with two controller continuations. The same
// seven training windows were sealed before this ablation. Never let a
// pursuit replace either controller while comparing these two factors.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {home} from './mistvale-evolution-beacon-hard-transfer.mjs'
import {previous,run as control,different,turn,input} from './mistvale-evolution-beacon-hard-continuity.mjs'
export {previous}
const url=new URL(import.meta.url)
const revision=version([url.href,...['beacon-hard-arsenal','beacon-hard-continuity','rendezvous-play',
  'circuit-relief-origin','rally-field-origin','rally-field-shift-policy'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='beacon-carry-'+revision
const arms=['cut-none','cut-sale','carry-sale','cut-line','carry-line']
export function block(start,arm){
  assert.ok(arms.includes(arm))
  const [keep,setting]=arm.split('-')
  const common={start,span:40,carry:keep==='carry'}
  if(setting==='none')return common
  return {...common,trade:true,heal:setting==='line'?52:0,
    recruits:setting==='line'?'ranged':null,fill:'ranged'}
}
// A historical shift was conditional on finding a new refill at a
// particular point in the turn. After purchases its hidden assumption
// may no longer hold. If so, release only this turn's residual queue.
export function guarded(ctx,parent,controller,releases){
  if(controller.kind!=='shift')return parent
  return v=>{
    let driver=parent(v),released=false
    if(v.round!==controller.start)return driver
    return {next(live=v){
      try{return driver.next(live)}
      catch(error){
        if(released||!['Lost public opportunity','Unavailable refill'].includes(error.message))throw error
        released=true
        releases.push({round:v.round,reason:error.message})
        driver=ctx.fallback(live)
        return driver.next(live)
      }
    }}
  }
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),model=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  await batch(url,workerData,null,t=>{
    const log=[],releases=[]
    const data=match(M,t.proof,ctx=>guarded(ctx,turn(M,ctx,model,t,log),t.controller,releases))
    const link=digest([t.key,data,log])
    if(repeat){
      const ref=packed(t.file)
      assert.equal(link,ref.link)
      assert.deepEqual(releases,ref.releases)
    }else{
      assert.ok(!existsSync(t.file))
      compress(t.file,{link,data,log,releases})
    }
    return link
  })
}
export function setup(base){
  const eligible=base.rows.filter(t=>t.equal).map(t=>t.id)
  assert.deepEqual(eligible,base.summary.eligible)
  const targets=base.all.filter(t=>eligible.includes(t.job.id)).map(({job,task},i)=>{
    assert.ok(base.rows.find(t=>t.id===job.id).equal)
    const {id,controller,parent,start,prefix}=task
    return {id,controller,parent,start,prefix}
  })
  const plan={previous,revision,control:base.summary,arms,targets}
  const key=digest(plan),dir=join(home,'carry',key)
  const all=targets.slice().reverse().flatMap(t=>arms.map(arm=>{
    const {job}=base.all.find(z=>z.job.id===t.id)
    const task={...t,arm,blocks:[block(t.start,arm)]}
    return {job,task,file:join(dir,arm,t.id+'.json.gz'),key:digest([key,task])}
  }))
  return {key,dir,plan,all,base}
}
function inspect(db,t){
  const {task,job,key,file}=t,{arm,id,prefix}=task
  const item=packed(file),{data,log,link,releases}=item
  assert.equal(link,digest([key,data,log]))
  const actual=outcome(data,job.proof.row.seat)
  assert.deepEqual(check(job,data),actual.result)
  assert.equal(digest(data.trace.slice(0,prefix.n)),prefix.hash)
  assert.equal(data.trace[prefix.n][1],task.start)
  assert.deepEqual(data.events.filter(e=>e.stage==='beacon').map(({offset,...e})=>e),log)
  const parent=packed(db.base.all.find(t=>t.job.id===id).file).data
  const compare=(target)=>{
    const expected=outcome(target,job.proof.row.seat)
    const split=different(target.trace,data.trace)
    if(!split)assert.deepEqual(target.result,data.result)
    return {expected,split,rank:expected.rank-actual.rank,turns:actual.survived-expected.survived}
  }
  const root=compare(parent),[which,setting]=arm.split('-')
  if(setting==='none')assert.equal(log.length,0)
  const same=t=>t.task.id===id
  const cut=which==='carry'?compare(packed(db.all.find(t=>same(t)&&t.task.arm==='cut-'+setting).file).data):null
  const transfer=setting==='none'?null:compare(packed(db.base.transfer.all.find(t=>same(t)&&t.task.arm===setting).file).data)
  const first=data.events.find(e=>e.stage==='beacon')?.offset??null
  if(which==='carry'&&!releases.length){
    // Before the first economic command there can be no drift.
    if(first===null)assert.equal(root.split,null)
    else assert.equal(digest(data.trace.slice(0,first)),digest(parent.trace.slice(0,first)))
  }
  const orders={sold:log.filter(e=>e.action.op==='sell').length,called:log.filter(e=>e.action.kind==='recruit').length,
    healed:log.filter(e=>e.action.item==='daybreak').length}
  return {...task,key,link,actual,releases,first,orders,extra:log.length,root,cut,transfer}
}
const proofName=t=>'proof-'+t.task.arm+'-'+t.task.id
export function stats(rows,group){
  const list=rows.filter(t=>t[group])
  return {n:list.length,distinct:list.filter(t=>t[group].split).length,
    wins:list.filter(t=>t.actual.result.win).length,rankUp:list.filter(t=>t[group].rank>0).length,
    rankDown:list.filter(t=>t[group].rank<0).length,longer:list.filter(t=>t[group].turns>0).length,
    shorter:list.filter(t=>t[group].turns<0).length}
}
export async function run({threads=2,verify=false,repeat=false}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(await control({verify:true})),{all,dir,key}=db
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  write(dir,'plan',db.plan,locked)
  const pending=all.filter(t=>!existsSync(t.file))
  if(locked)assert.equal(pending.length,0)
  if(pending.length){
    console.log(JSON.stringify({dir,pending:pending.length}))
    await batch(url,tag+'/play',pending.map(input),null,threads)
  }
  const rows=all.map(t=>inspect(db,t))
  const wins=all.filter((_,i)=>rows[i].actual.result.win)
  const again=wins.filter(t=>repeat||!existsSync(join(dir,proofName(t)+'.json')))
  if(again.length){
    assert.ok(!locked||repeat)
    const links=await batch(url,tag+'/repeat',again.map(input),null,threads)
    for(const [i,t] of again.entries())write(dir,proofName(t),{key:t.key,link:links[i]},locked)
  }
  for(const t of wins)assert.deepEqual(read(join(dir,proofName(t)+'.json')),{key:t.key,link:packed(t.file).link})
  const summary={key,n:rows.length,hash:digest(rows),
    unique:new Set(rows.map(t=>t.actual.result.hash)).size,
    successes:rows.filter(r=>r.actual.result.win).map(r=>[r.id,r.arm,r.link]),
    releases:rows.filter(r=>r.releases.length).map(r=>[r.id,r.arm,r.releases]),
    root:arms.map(arm=>({arm,...stats(rows.filter(t=>t.arm===arm),'root')})),
    cut:stats(rows,'cut'),transfer:stats(rows.filter(t=>t.cut),'transfer')}
  write(dir,'rows',rows,locked)
  write(dir,'summary',summary,locked)
  console.log(JSON.stringify(summary))
  return {db,all,rows,summary}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},threads:{type:'string'}}})
  await run({...v,threads:Number(v.threads??2)})
}
