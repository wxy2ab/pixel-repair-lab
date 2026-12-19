// Timings around the stocked twin shooters. Reuse the exact controller.
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'

import {home,game} from './mistvale-evolution-estuary-series.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

import {setup as first} from './mistvale-evolution-tideline-hit.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {strategy,methods} from './mistvale-evolution-tideline-hit-policy.mjs'
import {redirect} from './mistvale-evolution-tideline-hit-redirect.mjs'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-tideline-hit-follow.mjs')])
const tag='tideline-hit-follow/'+revision
const bank=methods.find(q=>q.name==='bank')
export const windows=[{...bank,name:'swift',start:4,go:5},{...bank,name:'patient',start:5,go:7}]

export function setup(){
  const old=first(),d=join(old.dir,'budget-4'),rows=get(d,'rows'),s=get(d,'summary')
  assert.deepEqual([s.key,s.hash,rows.length,s.attempts],[old.key,digest(rows),70,280])
  const tasks=rows.filter(t=>!t.best).map(t=>{
    const ref=old.plan.tasks[t.idx]
    assert.deepEqual([ref.map.i,ref.seat,t.paid.length],[t.i,t.seat,4])
    assert.ok(t.paid.every(a=>!a.result.win))
    return {...ref,seen:[...new Set([...ref.seen,...t.paid.map(a=>a.result.hash)])],idx:t.idx}
  })
  assert.equal(tasks.length,s.pending)
  const plan={revision,source:old.key,hash:s.hash,engine:old.plan.engine,risk:old.plan.risk,split:'search',windows,tasks}
  const key=digest(plan),dir=join(home,'../tideline-hit',key)
  return {plan,key,dir,risk:old.risk,rows}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M),{plan,dir,key,risk,rows}=setup()
  batch(url,tag,null,({j,verify,rerun})=>{
    const {map,seat,combat,seen,idx}=plan.tasks[j],known=new Set(seen)
    const run=(q,k,parent)=>{
      const arm=parent?'redirect':q.name,file=path(dir,map,seat,arm)
      const start=()=>game(M,mask,map,seat,(P,ctx,base,record)=>(parent?redirect:strategy)(P,ctx,base,record,risk,q))
      const fresh=!existsSync(file)
      if(fresh){
        assert.ok(!verify)
        const one=start(),receipt=check(M,map,one,seat),request=digest([key,map.i,map.terrain,seat,arm])
        compress(file,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const {one,receipt,link}=verified(dir,key,map,seat,arm)
      if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
      const d=one.data,result=terminal(d,seat),report=metrics(M,map,d,seat,arm)
      assert.deepEqual([d.combat,d.repairs,report.hash,report.won],[combat,[],result.hash,result.win])
      if(result.win||rerun)assert.equal(digest(one),digest(start()))
      if(parent){
        const first=t=>t.report.own.find(e=>e.removed)
        assert.deepEqual(first({report}),first(parent))
        const split=first(parent).offset
        const stored=parent.n<=4?{dir:join(home,'../tideline-hit',plan.source),key:plan.source}:{dir,key}
        const ref=verified(stored.dir,stored.key,map,seat,parent.arm)
        assert.equal(ref.link,parent.link)
        assert.deepEqual(ref.one.data.trace.slice(0,split+1),d.trace.slice(0,split+1))
      }
      const duplicate=known.has(result.hash)
      known.add(result.hash)
      const horns=d.trace.filter(([side,,a])=>side===seat&&a.kind==='use'&&a.item==='skyhorn').length
      const focus=report.own.filter((e,j,ts)=>ts.slice(0,j).some(z=>z.round===e.round&&z.target===e.target)).length
      const attacks=d.trace.filter(([k,,a])=>k===seat&&a.kind==='attack').length
      const lowest=report.own.length?Math.min(...report.own.map(e=>e.left)):null
      return {arm,n:5+k,q,horns,focus,report,commands:receipt.n,result,link,duplicate,attacks,lowest,
        out:d.result.outAt[seat]??result.rounds,
        parent:parent?.arm??null,redirects:one.observations.filter(t=>t.value.stage==='redirect').length}
    }
    const paid=windows.map((q,k)=>run(q,k))
    const parent=selectParent([...rows[idx].paid,...paid])
    if(parent)paid.push(run(parent.q,2,parent))
    return {idx,paid}
  })
}
const count=(ts,f)=>ts.filter(f).length
export function selectParent(paid){
  if(paid.some(t=>t.result.win))return null
  return paid.filter(t=>t.report.kills).sort((a,b)=>b.report.kills-a.report.kills||
    b.report.alive-a.report.alive||a.result.losses-b.result.losses||a.n-b.n)[0]??null
}
export function combine(rows,extra){
  return rows.map(t=>{
    const next=extra.get(t.idx)
    if(t.best){assert.ok(!next);return t}
    const parent=selectParent([...t.paid,...next.slice(0,2)])
    assert.deepEqual(next.map(z=>z.n),parent?[5,6,7]:[5,6])
    if(parent)assert.equal(parent.arm,next[2].parent)
    const paid=[...t.paid,...next]
    let best=0,first=0
    for(const a of paid)if(a.result.win){
      first||=a.n
      if(!best||improves(paid[best-1].result,a.result))best=a.n
    }
    return {...t,first,best,paid}
  })
}
export async function search(verify=false,rerun=false){
  const {plan,key,dir,rows:prior}=setup(),out=join(dir,'budget-7')
  const closed=verify||rerun||existsSync(join(out,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.tasks.map((t,j)=>({j,verify:closed,rerun}))
    console.log(JSON.stringify({key,extra:3,n:jobs.length}))
    const extra=await batch(url,tag,jobs,null,2)
    const rows=combine(prior,new Map(extra.map(t=>[t.idx,t.paid])))
    const pending=rows.filter(t=>!t.best).map(({i,index,seat,players,paid})=>({index,i,seat,players,kills:Math.max(...paid.map(a=>a.report.kills))}))
    const csv=[['batch','map','seat','players','n','arm','hit','kills','focus','horns','won','rounds','losses','duplicate','best','key','file','hash']]
    for(const r of rows)for(const a of r.paid)csv.push([r.index,r.i,r.seat,r.players,a.n,a.arm,a.report.hit??'',a.report.kills,a.focus,a.horns,
      +a.result.win,a.result.rounds,a.result.losses,+a.duplicate,+(a.n===r.best),a.n<=4?plan.source:key,[r.i,r.seat,a.arm].join('-')+'.json.gz',a.result.hash])
    write(out,'rows',rows,closed);write(out,'pending',pending,closed)
    const attempts=rows.flatMap(t=>t.paid)
    const summary={key,hash:digest(rows),prior:plan.source,attempts:attempts.length,unique:count(attempts,a=>!a.duplicate),
      commands:attempts.reduce((n,t)=>n+t.commands,0),restored:count(rows,t=>t.best),additional:count(rows,t=>t.first>4),pending:pending.length,
      wins:count(attempts,a=>a.result.win),newKills:count(rows,t=>t.paid.some(a=>a.report.kills)),
      byArm:Object.fromEntries([...methods,...windows,{name:'redirect'}].map(({name})=>{
        const ts=attempts.filter(a=>a.arm===name)
        return [name,{n:ts.length,novel:count(ts,a=>!a.duplicate),hit:count(ts,a=>a.report.hit),kills:count(ts,a=>a.report.kills),
          focus:count(ts,a=>a.focus),horn:count(ts,a=>a.horns),wins:count(ts,a=>a.result.win),only:count(rows,t=>t.paid.some(a=>a.arm===name&&a.result.win)&&!t.paid.some(a=>a.arm!==name&&a.result.win))}]
      })),csv:table(out,'attempts',csv,closed),best:table(out,'best',csv.filter((v,j)=>!j||v[14]),closed)}
    write(out,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await search(process.argv.includes('--verify'),process.argv.includes('--rerun'))
