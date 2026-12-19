// Frozen continuation. Hold the original until first kill on twenty seats.
// Two bounded interventions for the remaining twenty-eight without a kill.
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


import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {strategy,methods} from './mistvale-evolution-tideline-hit-policy.mjs'
import {setup as previous,selectParent} from './mistvale-evolution-tideline-hit-follow.mjs'
import {budget} from './mistvale-evolution-delta-mobile.mjs'
import {afterKill} from './mistvale-evolution-tideline-hold-live.mjs'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-tideline-hit-late.mjs')])
const tag='tideline-hit-late/'+revision,priorKey='31d8f5b92b8a5878b918e482b8224fdacf973e0675ab5917827a6ca4ab711da2'
const bank=methods.find(q=>q.name==='bank')
export const styles=[
  {arm:'rove',opening:bank,move:{lane:'conceal',start:1,span:3,role:'left',mode:'cover'}},
  {arm:'shift',opening:bank,move:{lane:'lateral',start:4,span:3,role:'right',mode:'cover'}}
]
export function planFor(paid){
  assert.ok(paid.every(t=>!t.result.win))
  const parent=selectParent(paid.slice(0,6))
  if(!parent)return styles
  assert.deepEqual([paid.length,paid[6].parent],[7,parent.arm])
  return [{arm:'wings',opening:parent.q,parent:parent.arm}]
}
export function trial(M,ctx,base,record,risk,q){
  const opening=strategy(M,ctx,base,record,risk,q.opening)
  const field=q.move?budget(M,ctx,opening,q.move):opening
  return afterKill(M,ctx,base,record,risk,field,'wings')
}
export function setup(){
  const old=previous(),dir0=join(old.dir,'budget-7'),rows=get(dir0,'rows'),s=get(dir0,'summary')
  assert.deepEqual([old.key,s.key,s.hash,s.pending],[priorKey,priorKey,digest(rows),48])
  const tasks=rows.filter(t=>!t.best).map(t=>{
    const ref=old.plan.tasks.find(u=>u.idx===t.idx)
    assert.deepEqual([ref.map.i,ref.seat],[t.i,t.seat])
    return {...ref,seen:[...new Set([...ref.seen,...t.paid.map(a=>a.result.hash)])],options:planFor(t.paid)}
  })
  assert.deepEqual([tasks.length,tasks.filter(t=>t.options.length===1).length],[48,20])
  const plan={revision,initial:old.plan.source,source:old.key,hash:s.hash,engine:old.plan.engine,risk:old.plan.risk,split:'search',tasks}
  const key=digest(plan),dir=join(home,'../tideline-hit',key)
  return {plan,key,dir,risk:old.risk,rows}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M),{plan,dir,key,risk,rows}=setup()
  batch(url,tag,null,({j,verify,rerun})=>{
    const {map,seat,combat,seen,idx,options}=plan.tasks[j],known=new Set(seen)
    const prior=rows[idx].paid
    const paid=options.map((q,k)=>{
      const arm=q.arm,file=path(dir,map,seat,arm)
      const start=()=>game(M,mask,map,seat,(P,ctx,base,record)=>trial(P,ctx,base,record,risk,q))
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
      if(q.parent){
        const parent=prior.find(t=>t.arm===q.parent)
        const first=t=>t.report.own.find(e=>e.removed)
        assert.deepEqual(first({report}),first(parent))
        const split=first(parent).offset
        const key0=parent.n<=4?plan.initial:plan.source
        const ref=verified(join(home,'../tideline-hit',key0),key0,map,seat,parent.arm)
        assert.equal(ref.link,parent.link)
        assert.deepEqual(ref.one.data.trace.slice(0,split+1),d.trace.slice(0,split+1))
      }
      const duplicate=known.has(result.hash)
      known.add(result.hash)
      const horns=d.trace.filter(([side,,a])=>side===seat&&a.kind==='use'&&a.item==='skyhorn').length
      const focus=report.own.filter((e,j,ts)=>ts.slice(0,j).some(z=>z.round===e.round&&z.target===e.target)).length
      const attacks=d.trace.filter(([k,,a])=>k===seat&&a.kind==='attack').length
      const lowest=report.own.length?Math.min(...report.own.map(e=>e.left)):null
      const orders=one.orders[seat]
      return {arm,n:prior.length+k+1,q,horns,focus,report,commands:receipt.n,result,link,duplicate,attacks,lowest,
        out:d.result.outAt[seat]??result.rounds,parent:q.parent??null,
        moves:orders.filter(t=>t.stage==='command/mobile'&&t.action.kind==='move').map(t=>t.round),
        wings:orders.filter(t=>t.stage==='command/wings').length}
    })
    return {idx,paid}
  })
}
const count=(ts,f)=>ts.filter(f).length
export function combine(rows,extra){
  return rows.map(t=>{
    if(t.best){assert.ok(!extra.has(t.idx));return t}
    const next=extra.get(t.idx)
    assert.deepEqual(next.map(a=>a.q),planFor(t.paid))
    const paid=[...t.paid,...next]
    let best=0,first=0
    for(const [j,a] of paid.entries()){
      assert.equal(a.n,j+1)
      if(!a.result.win)continue
      first||=a.n
      if(!best||improves(paid[best-1].result,a.result))best=a.n
    }
    return {...t,first,best,paid}
  })
}
const late=a=>['rove','shift','wings'].includes(a.arm)
export async function search(verify=false,rerun=false){
  const {plan,key,dir,rows:prior}=setup(),out=join(dir,'budget-8')
  const closed=verify||rerun||existsSync(join(out,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.tasks.map((t,j)=>({j,verify:closed,rerun}))
    console.log(JSON.stringify({key,extra:76,n:jobs.length}))
    const extra=await batch(url,tag,jobs,null,2)
    const rows=combine(prior,new Map(extra.map(t=>[t.idx,t.paid])))
    const pending=rows.filter(t=>!t.best).map(({i,index,seat,players,paid})=>({index,i,seat,players,kills:Math.max(...paid.map(a=>a.report.kills))}))
    const csv=[['batch','map','seat','players','n','arm','hit','kills','focus','horns','won','rounds','losses','duplicate','best','key','file','hash']]
    for(const r of rows)for(const a of r.paid)csv.push([r.index,r.i,r.seat,r.players,a.n,a.arm,a.report.hit??'',a.report.kills,a.focus,a.horns,
      +a.result.win,a.result.rounds,a.result.losses,+a.duplicate,+(a.n===r.best),a.n<=4?plan.initial:late(a)?key:plan.source,[r.i,r.seat,a.arm].join('-')+'.json.gz',a.result.hash])
    write(out,'rows',rows,closed);write(out,'pending',pending,closed)
    const attempts=rows.flatMap(t=>t.paid)
    const summary={key,hash:digest(rows),prior:plan.source,attempts:attempts.length,unique:count(attempts,a=>!a.duplicate),
      commands:attempts.reduce((n,t)=>n+t.commands,0),restored:count(rows,t=>t.best),additional:count(rows,t=>t.first&&late(t.paid[t.first-1])),pending:pending.length,
      wins:count(attempts,a=>a.result.win),newKills:count(rows,t=>t.paid.some(a=>a.report.kills)),
      byArm:Object.fromEntries([...new Set(attempts.map(a=>a.arm))].map(name=>{
        const ts=attempts.filter(a=>a.arm===name)
        return [name,{n:ts.length,moved:count(ts,a=>a.moves?.length),wings:count(ts,a=>a.wings),novel:count(ts,a=>!a.duplicate),hit:count(ts,a=>a.report.hit),kills:count(ts,a=>a.report.kills),
          focus:count(ts,a=>a.focus),horn:count(ts,a=>a.horns),wins:count(ts,a=>a.result.win),only:count(rows,t=>t.paid.some(a=>a.arm===name&&a.result.win)&&!t.paid.some(a=>a.arm!==name&&a.result.win))}]
      })),csv:table(out,'attempts',csv,closed),best:table(out,'best',csv.filter((v,j)=>!j||v[14]),closed)}
    write(out,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await search(process.argv.includes('--verify'),process.argv.includes('--rerun'))
