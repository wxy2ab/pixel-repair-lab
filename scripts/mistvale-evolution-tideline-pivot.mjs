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
import {game} from './mistvale-evolution-estuary-series.mjs'

import {home,runOne} from './mistvale-evolution-tideline-base.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'
import {strategy} from './mistvale-evolution-tideline-hit-policy.mjs'
import {afterKill} from './mistvale-evolution-tideline-hold-live.mjs'
import {budget} from './mistvale-evolution-delta-mobile.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'

const parent='c1da43f125a0a9c8c4b3c144cf6345151b3350af592e634e021991b49dc41132'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-tideline-pivot.mjs')]),tag='pivot/'+revision
const count=(rows,f)=>rows.filter(f).length
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const value=t=>45*t.report.kills+Math.min(20,t.report.alive)+16*Math.max(0,...t.report.own.map(e=>1-e.left/e.hp))-.35*t.result.losses
export function propose(past,paid){
  const usable=past.slice(0,6).sort((a,b)=>value(b)-value(a))
  const top=usable[0],other=usable.find(t=>t.arm!==top.arm&&t.result.hash!==top.result.hash)??top
  const first=past.slice().sort((a,b)=>value(b)-value(a))[0]
  const j=paid.length,front=j<2?top:other
  const danger=clamp((first.report.early??first.report.alive)-1,3,8)
  const alarm=!!first.report.kills,repeat=paid.at(-1)?.duplicate
  const guarded=alarm||first.report.alive<7
  const type=j%2===Number(!guarded)?'move':'shoot'
  const delay=j>1&&!repeat&&paid.some(t=>t.report.kills)
  const at=clamp((front.report.hit??6)-(delay?1:2),3,6)
  const start=clamp(danger-(j<2?0:2),2,7)
  const role=j<2?'right':'left'
  const move=type==='move'?{start,role,lane:j<2?'conceal':'lateral',mode:j<2?'wind':'march',span:4}:null
  const group=type==='shoot'?{start:at,fire:at+1,guard:j>=2,axis:j<2?1:-1,size:j<2?4:6,wind:true}:null
  return {type,opening:front.q,move,group,after:j<2?'wings':'counter',ancestor:front.arm}
}
export function act(M,ctx,base,record,risk,q){
  const opening=strategy(M,ctx,base,record,risk,q.opening)
  const change=q.move?budget(M,ctx,opening,q.move):wings(M,ctx,opening,q.group)
  return afterKill(M,ctx,base,record,risk,change,q.after)
}
function setup(){
  const h=join(home,'../tideline-hit',parent),d=join(h,'budget-8')
  const src=get(h,'plan'),s=get(d,'summary'),rows=get(d,'rows'),risk=model(63)
  assert.deepEqual([digest(src),s.key,s.hash,src.risk,src.engine,src.split],[parent,parent,digest(rows),risk.key,environment(),'search'])
  const tasks=rows.filter(t=>!t.best).map(t=>{
    const {map,seat,seen,combat}=src.tasks.find(r=>r.idx===t.idx)
    assert.deepEqual([map.i,seat],[t.i,t.seat])
    assert.ok(map.config.seed<0x80000000&&t.paid.every(a=>!a.result.win&&a.report.hash===a.result.hash))
    return {map,seat,combat,seen,past:t.paid.map(({arm,q,report,result,link})=>({arm,q,report,result,link}))}
  })
  assert.equal(tasks.length,42)
  const plan={parent,revision,source:s.hash,tasks,engine:src.engine,risk:risk.key,split:'search'}
  const key=digest(plan),dir=join(home,'pivot',key)
  return {key,dir,plan,risk:risk.m}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M),{dir,key,plan,risk}=setup()
  batch(url,tag,null,({j,verify})=>{
    const {map,seat,past,combat,seen}=plan.tasks[j],{i,index,players}=map
    const known=new Set([...seen,...past.map(a=>a.result.hash)]),paid=[]
    for(let k=0;k<4;k++){
      const q=propose(past,paid),arm=q.type+(k+1)
      const driver=(P,ctx,base,record)=>act(P,ctx,base,record,risk,q)
      const {link,one}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,false)
      const {data:d}=one,result=terminal(d,seat)
      assert.equal(d.combat,combat)
      for(const {offset,round,action} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
      const report=metrics(M,map,d,seat,arm)
      if(result.win)assert.equal(digest(game(M,mask,map,seat,driver)),digest(one))
      const duplicate=known.has(result.hash)
      known.add(result.hash)
      paid.push({arm,q,link,result,report,duplicate})
    }
    return {index,i,players,seat,kills:Math.max(...past.map(a=>a.report.kills)),paid}
  })
}
if(import.meta.main&&isMainThread){
  const {key,dir,plan}=setup()
  const closed=process.argv.includes('--verify')||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    console.log(JSON.stringify({key,n:plan.tasks.length}))
    const rows=await batch(url,tag,plan.tasks.map((_,j)=>({j,verify:closed})),null,Number(process.env.TIDELINE_THREADS||3))
    const games=rows.flatMap(t=>t.paid),pending=rows.filter(t=>!t.paid.some(a=>a.result.win))
    const csv=[['batch','map','seat','players','oldKills','branch','parent','newKills','winner','won','duplicate','rounds','losses','trace']]
    for(const t of rows)for(const a of t.paid){
      const r=a.result
      csv.push([t.index,t.i,t.seat,t.players,t.kills,a.arm,a.q.ancestor,a.report.kills,r.winner??'',+r.win,+a.duplicate,r.rounds,r.losses,r.hash])
    }
    const summary={key,hash:digest(rows),attempts:games.length,new:count(games,a=>!a.duplicate),orders:games.reduce((n,t)=>n+t.result.actions,0),
      won:count(games,t=>t.result.win),repaired:rows.length-pending.length,pending:pending.length,
      recovered:rows.filter(t=>t.paid.some(a=>a.result.win)).map(t=>t.i+'/'+t.seat),
      routes:Object.fromEntries([...Map.groupBy(games,t=>t.q.type)].map(([k,ts])=>[k,count(ts,t=>t.result.win)])),
      csv:table(dir,'trials',csv,closed)}
    write(dir,'rows',rows,closed);write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
