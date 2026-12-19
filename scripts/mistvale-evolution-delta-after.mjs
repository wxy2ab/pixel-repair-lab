// From the first elimination in each four-way early attack. Include both
// the subsequent wins and the losses. No opponent or prior action edited.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,game,check,control} from './mistvale-evolution-toll-eval-control.mjs'
import {setup as full} from './mistvale-evolution-bay-complete.mjs'
import {data} from './mistvale-evolution-bay-data.mjs'
import {where,panel,home} from './mistvale-evolution-delta-games.mjs'
import {plans,rescue} from './mistvale-evolution-delta-cover.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['delta-games','delta-policy','delta-cover','toll-eval-control',
  'harbor-shield','bay-data','fork-play','toll-archive'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='after/'+revision
const file=(dir,j)=>join(dir,'games',[j.i,j.seat,j.arm,j.mode].join('-')+'.json.gz')
const id=j=>[j.i,j.seat,j.arm].join('/')
export function select(rows){
  return rows.filter(t=>t.players===4).flatMap(t=>['spear','pair'].flatMap(arm=>{
    const c=t.contact[arm]
    if(c.first!=='out'||!c.out.killed)return []
    const subsequent=t.reports[arm].plans.find(q=>q.x.round>c.out.round)
    const {i,index,seat,players}=t
    return [{i,index,seat,players,arm,target:c.out.target,round:c.out.round,offset:c.out.offset,
      base:t.results[arm],link:t.links[arm],cash:subsequent?.x.money??null,guards:subsequent?.x.guards??null}]
  }))
}
export function setup(first,last){
  const batches=Array.from({length:last-first+1},(_,j)=>panel(j+first))
  const trials=select(batches.flatMap(t=>t.rows))
  const {weights,domain}=where(first).plan
  const plan={first,last,weights,domain,revision,plans,trials,split:'search',
    source:batches.map(t=>t.summary.hash),protocol:'Four-player spear and pair, first leader exchange ours and lethal in that turn.'}
  const key=digest(plan),dir=join(home,'after',key)
  return {dir,plan,key}
}
function anchor(t){
  const {dir}=where(t.index)
  const a=packed(join(dir,'games',[t.i,t.seat,t.arm].join('-')+'.json.gz'))
  assert.equal(a.link,t.link)
  assert.equal(digest([a.request,a.one,a.receipt]),t.link)
  assert.deepEqual(terminal(a.one.data,t.seat),t.base)
  return a.one.data
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights
  await batch(url,tag,null,({key,dir,j,map,verify})=>{
    weights??=get(dir,'weights')
    const t=get(dir,'plan')
    assert.deepEqual([digest(t),digest(weights),revision],[key,t.weights,t.revision])
    const before=anchor(j),request=digest([key,j,map]),path=file(dir,j)
    const fresh=!existsSync(path)
    const play=()=>game(M,weights,map,j.seat,(M,ctx,spec,record)=>
      rescue(M,ctx,control(M,ctx,spec),record,j.arm,j.mode))
    if(fresh){
      assert.ok(!verify)
      const one=play(),receipt=check(M,map,one,j.seat)
      compress(path,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,link,receipt,request:ref}=packed(path)
    if(!fresh)assert.deepEqual(check(M,map,one,j.seat),receipt)
    assert.deepEqual([ref,link,one.data.combat,one.data.terrain],
      [request,digest([request,one,receipt]),before.combat,before.terrain])
    const signals=one.observations.filter(t=>t.value.stage==='rescue')
    assert.ok(signals.length<=1)
    const mark=signals[0],result=terminal(one.data,j.seat)
    if(!mark)assert.equal(result.hash,j.base.hash)
    else{
      assert.deepEqual([mark.value.target,mark.value.round],[j.target,j.round])
      assert.ok(mark.offset>j.offset)
      assert.deepEqual(one.data.trace.slice(0,mark.offset),before.trace.slice(0,mark.offset))
      assert.equal(one.data.trace[mark.offset-1][2].target,j.target)
    }
    const orders=one.orders[j.seat].filter(t=>t.stage==='command/rescue')
    if(!orders.length)assert.equal(result.hash,j.base.hash)
    if(result.win&&result.hash!==j.base.hash)assert.equal(digest(one),digest(play()))
    return {j,link,result,at:mark?.offset??null,orders:orders.map(t=>t.action),repairs:one.data.repairs.length}
  })
}
export function analyze(trials,replies){
  const count=(xs,k)=>xs.filter(k).length
  return {n:trials.length,physical:new Set(trials.map(t=>t.i+'/'+t.seat)).size,base:count(trials,t=>t.base.win),
    all:count(trials,t=>t.base.win||replies.some(v=>id(v.j)===id(t)&&v.result.win)),
    repairs:replies.reduce((s,t)=>s+t.repairs,0),
    arms:Object.fromEntries(plans.map(mode=>{
      const a=replies.filter(t=>t.j.mode===mode)
      return [mode,{n:a.length,triggered:count(a,t=>t.at!==null),active:count(a,t=>t.orders.length>0),
        changed:count(a,t=>t.result.hash!==t.j.base.hash),wins:count(a,t=>t.result.win),
        gained:count(a,t=>t.result.win&&!t.j.base.win),lost:count(a,t=>!t.result.win&&t.j.base.win),
        timeout:count(a,t=>t.result.timeout)}]
    }))}
}
export function book(first,last){
  const {dir,plan,key}=setup(first,last)
  const rows=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual([get(dir,'plan'),summary.key,summary.hash],[plan,key,digest(rows)])
  return {dir,key,plan,rows,summary}
}
export async function run(first,last,verify=false){
  const {dir,plan,key}=setup(first,last)
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    const weights=full(63).weights
    assert.equal(digest(weights),plan.weights)
    write(dir,'plan',plan,closed)
    write(dir,'weights',weights,closed)
    const cache=new Map()
    const jobs=plan.trials.flatMap(t=>{
      if(!cache.has(t.index))cache.set(t.index,data(t.index).maps)
      const map=cache.get(t.index).find(m=>m.i===t.i)
      return plans.map(mode=>({key,dir,j:{...t,mode},map,verify:closed}))
    })
    console.log(JSON.stringify({first,last,key,n:jobs.length}))
    const rows=await batch(url,tag,jobs,null,Number(process.env.DELTA_THREADS||2))
    const cv=[['batch','map','seat','arm','mode','before','win','timeout','rounds','losses','after_kill','interventions','hash','link']]
    for(const [k,{j,at,result:r,link,orders}] of rows.entries()){
      assert.deepEqual(j,jobs[k].j)
      assert.equal(at,rows[k-k%plans.length].at)
      cv.push([j.index,j.i,j.seat,j.arm,j.mode,+j.base.win,+r.win,+r.timeout,r.rounds,r.losses,at,orders.length,r.hash,link])
    }
    const summary={key,hash:digest(rows),csv:table(dir,'outcomes',cv,closed),...analyze(plan.trials,rows)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(Number(process.argv[2]),Number(process.argv[3]),process.argv.includes('--verify'))
