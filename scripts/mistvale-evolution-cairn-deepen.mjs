// Anytime follow-up on hard seats. A paid trace is a proposal for its
// descendants, never an action list passed to the engine. The opening,
// transition turn and defense budget can mutate independently.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {native,game,control,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,parent,pinned,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {totals} from './mistvale-evolution-cairn-cycle.mjs'
import {fold} from './mistvale-evolution-cairn-expand.mjs'
import {execute,propose,reason} from './mistvale-evolution-delta-mutate.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {policy} from './mistvale-evolution-delta-policy.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'
import {blend,recipes} from './mistvale-evolution-cairn-blend.mjs'

const source='70e6bce82fa7e1acaf7ad2cad611262219d2746d2912fd91bfe570bb5f262738'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-cairn-deepen.mjs')])
const tag='deepen/'+revision
const id=t=>t.i+'/'+t.seat
const modes={free:{...responses.brace,cost:0},keep:responses.keep,brace:responses.brace,
  save:{...responses.keep,cost:0},light:{...responses.brace,hit:.18,dead:.13,cost:12}}
function score({report:r,result:g}){
  const damage=Math.max(0,...r.own.map(u=>Math.max(0,u.hp-u.left)/Math.max(1,u.hp)))
  return 20*Number(g.win)+2*r.kills+damage+.04*Math.min(r.alive,15)-.016*g.losses-.27*Number(g.timeout)
}
const unique=xs=>[...Map.groupBy(xs,t=>t.result.hash).values()].map(g=>g[0])
export function suggest(episode,earlier,current,library){
  const paid=[...earlier,...current],top=unique([...episode,...paid]).sort((a,b)=>score(b)-score(a))
  const j=current.length,seen=new Set(current.map(t=>digest(t.proposal)))
  const repeat=j>0&&current.at(-1).duplicate!==null
  const open=propose(episode,[...earlier,...current.filter(t=>t.q.start)]).q
  const mix=j%4===3||repeat
  const mode=reason(top[0].report)
  const routes=mode==='hold'?['save','keep','free','brace','light']:['keep','free','brace','light','save']
  for(let k=0;k<300;k++){
    const prior=top[(Math.floor(j/3)+Math.floor(k/5))%Math.min(top.length,mix?10:4)]
    const q=mix&&library.length&&(j+k)%2?library[(Math.floor(j/4)+k)%library.length]:
      mix||j%5===4?open:prior.q
    const contact=prior.report.incoming[0]?.round??prior.report.hit??prior.report.alive
    const at=Math.max(4,Math.min(13,contact-1))
    const start=[at,4,at,Math.max(4,at-1),5,6,7,8,9,10,11,12,13][(k+Math.floor(j/2))%13]
    const guard=routes[(j+k)%routes.length]
    const strike=(j+k)%3!==0
    const proposal={q,start,guard,strike}
    if(!seen.has(digest(proposal)))return {proposal,mode,ancestor:prior.result.hash,repeat}
  }
  throw Error('No distinct follow-up')
}
export function driver(M,ctx,spec,record,m,p){
  const base=control(M,ctx,spec)
  const counter=p.strike?blend(M,ctx,spec,record,base,m,recipes.watch):base
  const fallback=v=>v.round>=p.start?counter(v):base(v)
  const strategy=p.q.start?execute(M,ctx,fallback,record,p.q):policy(M,ctx,fallback,record,()=>p.q.arm)
  const guard=shelter(M,ctx,strategy,m,modes[p.guard],record)
  return rebuild(M,ctx,v=>v.round>=p.start?guard(v):strategy(v),record,repairs.return)
}
function setup(){
  const origin=join(home,'resolve',source),old=get(origin,'plan'),s=get(origin,'summary')
  const rows=get(origin,'rows'),seats=get(origin,'seats'),risk=model(63)
  assert.deepEqual([digest(old),s.key,old.split,old.weights,old.engine,s.hash,s.episodes],
    [source,source,'search',pinned,environment(),digest(rows),digest(seats)])
  const tasks=[]
  for(const r of rows.filter(t=>!t.best)){
    const j=seats.findIndex(t=>id(t)===id(r)),{map,seat,combat}=old.tasks[j]
    assert.ok(r.i===map.i&&r.seat===seat&&seats[j].paid.length===8&&!seats[j].first)
    const candidates=seats.filter(t=>t.first&&t.i!==r.i)
      .map(t=>({q:t.paid[t.first-1].q,p:old.tasks[t.idx].map}))
    const rank=t=>3*(t.p.players===map.players)+2*(t.p.config.fog===map.config.fog)+(t.p.config.richness===map.config.richness)
    const library=candidates.sort((a,b)=>rank(b)-rank(a)).map(t=>t.q)
    tasks.push({map,seat,combat,j,library,history:r.choices.map(c=>[c.result.hash,c.arm])})
  }
  const plan={source,revision,engine:old.engine,weights:pinned,split:'search',risk:risk.key,inputs:s.episodes,tasks,
    stop:'Two more trials after finding a win, within the current budget. Prefix archives remain immutable.'}
  const key=digest(plan),dir=join(home,'deepen',key)
  return {plan,key,dir,rows,seats,m:risk.m}
}
if(!isMainThread&&workerData===tag){
  const M=native(),weights=parent()
  installKnownForts(M)
  const {plan,key,dir,seats,m}=setup()
  await batch(url,tag,null,({index,max,verify})=>{
    const {map,seat,combat,j,history,library}=plan.tasks[index],{i}=map
    const {episode,paid}=seats[j],seen=new Map(history),current=[]
    let first=null
    for(let n=1;n<=max&&(!first||n<=first+2);n++){
      const next=suggest(episode,paid,current,library),{proposal}=next
      const arm='follow-'+n+'-'+digest(next).slice(0,12),file=path(dir,map,seat,arm)
      write(dir,'plans/'+i+'-'+seat+'-'+n,{key,index,arm,next},verify)
      const fresh=!existsSync(file)
      if(fresh){
        assert.ok(!verify)
        const one=game(M,weights,map,seat,(P,ctx,spec,record)=>driver(P,ctx,spec,record,m,proposal))
        const request=digest([key,i,map.terrain,seat,arm]),receipt=check(M,map,one,seat)
        compress(file,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const {one,link,receipt}=verified(dir,key,map,seat,arm),d=one.data
      if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
      assert.deepEqual([d.combat,d.repairs],[combat,[]])
      const report=metrics(M,map,d,seat,arm),result=terminal(d,seat)
      assert.deepEqual([report.hash,report.won],[result.hash,result.win])
      const duplicate=seen.get(result.hash)??null
      if(!duplicate)seen.set(result.hash,'delta/'+arm)
      const entry={i,index:map.index,seat,n,arm,q:proposal.q,...next,result,report,link,duplicate}
      current.push(entry)
      if(result.win)first??=n
    }
    return {i,seat,index,first,current}
  })
}
export async function run(max,verify=false){
  assert.ok(Number.isSafeInteger(max)&&max>=1&&max<=64)
  const {key,dir,plan,rows}=setup(),out=join(dir,'budget-'+max)
  const closed=verify||existsSync(join(out,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.tasks.map((_,index)=>({index,max,verify:closed}))
    console.log(JSON.stringify({key,max,n:jobs.length}))
    const seats=await batch(url,tag,jobs,null,Number(process.env.CAIRN_THREADS||6))
    const trials=seats.flatMap(t=>t.current)
    const {rows:updated,games}=fold(rows,trials)
    for(const [i,t] of games.entries())assert.equal(t.duplicate,trials[i].duplicate)
    const pending=updated.filter(t=>!t.best)
    const summary={key,max,rows:digest(updated),games:digest(games),before:totals(rows),totals:totals(updated),
      completeMaps:[...Map.groupBy(updated,t=>t.i).values()].filter(g=>g.every(t=>t.best)).length,
      first:Object.fromEntries(Object.entries(Object.groupBy(seats,t=>t.first)).map(([k,ts])=>[k,ts.length])),
      applied:games.length,distinct:games.filter(t=>!t.duplicate).length,wins:games.filter(t=>t.result.win).length}
    for(const [k,v] of Object.entries({rows:updated,games,pending,seats}))write(out,k,v,closed)
    const lines=[['batch','map','seat','players','won','attempts','different','best','rounds','losses','link'],
      ...updated.map(t=>[t.index,t.i,t.seat,t.players,+!!t.best,t.attempts,t.distinct,t.best?.arm??'',
        t.best?.result.rounds??'',t.best?.result.losses??'',t.best?.link??''])]
    summary.csv=table(out,'seats',lines,closed)
    write(out,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(Number(process.argv[2]),process.argv.includes('--verify'))
