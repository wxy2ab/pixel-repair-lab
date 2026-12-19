// Adaptive search on the unresolved seats from one expansion archive.
// All post-game facts stay in the scheduler. Only the executable plan
// crosses the player boundary. The opponent always gets a fresh turn.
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
import {execute,propose,reason,styles} from './mistvale-evolution-delta-mutate.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'

export const source='e4afc4a1269ee0577d84c41643de1d12a583a5624d6df0851206a6d45c12cae0'
const url=new URL(import.meta.url),origin=join(home,'expand',source)
const revision=version([url.href,...sources('mistvale-evolution-delta-mutate.mjs'),...sources('mistvale-evolution-truce-play.mjs'),
  ...['known-forts','toll-eval-control','cairn-arena','cairn-cycle','cairn-expand','cairn-rank','delta-hard-observe',
    'bay-timing-failure','fork-play','toll-archive'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='cairn-resolve/'+revision,id=t=>t.i+'/'+t.seat
const remaining=rows=>rows.filter(r=>!r.best).map(({index,i,seat,players,fog,choices})=>
  ({index,i,seat,players,fog,attempts:choices.map(({arm,link})=>({arm,link}))}))
export function prepare(){
  const old=get(origin,'plan'),rows=get(origin,'rows'),pending=get(origin,'pending')
  const games=get(origin,'games'),s=get(origin,'summary'),engine=environment()
  assert.deepEqual([digest(old),s.key,old.split,old.engine,old.weights,digest(rows),digest(games),rows.length,pending.length],
    [source,source,'search',engine,pinned,s.hash,s.links,324,77])
  assert.deepEqual(remaining(rows),pending)
  const tasks=pending.map(t=>{
    const {map,seat,combat}=old.tasks.find(q=>q.map.i===t.i&&q.seat===t.seat)
    assert.ok(map.index===t.index&&map.index>=64&&map.index<=81)
    const prior=games.filter(g=>id(g)===id(t)).map(({arm,link,result})=>({arm,link,result}))
    assert.deepEqual(prior.map(t=>t.arm),styles)
    assert.ok(prior.every(t=>!t.result.win))
    const history=rows.find(q=>id(q)===id(t)).choices.map(c=>[c.result.hash,c.arm])
    return {map,seat,combat,prior,history}
  })
  const plan={revision,source,split:'search',engine,weights:pinned,hash:s.hash,links:s.links,min:3,max:8,tasks}
  const key=digest(plan),dir=join(home,'resolve',key)
  return {key,dir,plan,rows}
}
if(!isMainThread&&workerData===tag){
  const M=native(),weights=parent()
  installKnownForts(M)
  let plan
  await batch(url,tag,null,({key,dir,idx,verify})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision,plan.weights,plan.source],[key,revision,digest(weights),source])
    }
    const {map,seat,combat,prior,history}=plan.tasks[idx]
    const {i,index}=map,seen=new Map(history)
    const episode=prior.map(({arm,link,result})=>{
      const g=verified(origin,source,map,seat,arm)
      assert.deepEqual([g.link,g.one.data.combat,terminal(g.one.data,seat)],[link,combat,result])
      const report=metrics(M,map,g.one.data,seat,arm)
      assert.equal(report.hash,result.hash)
      return {q:{arm},link,report,result}
    })
    const paid=[]
    let first=null
    for(let n=1;n<=plan.max&&(first===null||n<=plan.min);n++){
      const choice=propose(episode,paid),{q}=choice
      assert.ok(!paid.some(t=>digest(t.q)===digest(q)))
      const arm='resolve-'+n+'-'+digest(choice).slice(0,16)
      const file=path(dir,map,seat,arm),fresh=!existsSync(file)
      write(dir,'plans/'+i+'-'+seat+'-'+n,{key,idx,i,seat,n,arm,choice},verify)
      if(fresh){
        assert.ok(!verify)
        const one=game(M,weights,map,seat,(P,ctx,spec,record)=>execute(P,ctx,control(P,ctx,spec),record,q))
        const receipt=check(M,map,one,seat),request=digest([key,i,map.terrain,seat,arm])
        compress(file,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const {one,link,receipt}=verified(dir,key,map,seat,arm),d=one.data
      if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
      const result=terminal(d,seat),report=metrics(M,map,d,seat,arm)
      assert.deepEqual([d.combat,report.hash,receipt.hash,receipt.n],[combat,result.hash,result.hash,d.trace.length])
      if(result.win)first??=n
      const duplicate=seen.get(result.hash)??null
      if(!duplicate)seen.set(result.hash,'delta/'+arm)
      paid.push({i,index,seat,idx,n,arm,...choice,report,result,link,duplicate,repairs:d.repairs.length})
    }
    const out={i,index,seat,idx,first,episode,paid}
    write(dir,'seats/'+i+'-'+seat,out,verify)
    return out
  })
}
const count=(xs,f)=>xs.filter(f).length
function publish(db,seats,verify){
  const {dir,key,plan}=db
  assert.equal(seats.length,plan.tasks.length)
  const paid=seats.flatMap(t=>t.paid)
  const {rows,games}=fold(db.rows,paid)
  for(const [j,t] of games.entries())assert.equal(t.duplicate,paid[j].duplicate)
  const pending=remaining(rows),rescued=rows.filter((r,j)=>r.best&&!db.rows[j].best)
  const maps=rs=>count([...Map.groupBy(rs,t=>t.i).values()],g=>g.every(t=>t.best))
  const summary={key,source,hash:digest(rows),links:digest(games),episodes:digest(seats),added:games.length,
    distinct:count(games,t=>!t.duplicate),wins:count(games,t=>t.result.win),newWins:count(games,t=>!t.duplicate&&t.result.win),
    repairs:games.reduce((v,t)=>v+t.repairs,0),rescued:rescued.length,before:totals(db.rows),totals:totals(rows),
    completeMaps:[maps(db.rows),maps(rows)],byPlayers:Object.fromEntries([2,3,4].map(n=>[n,totals(rows.filter(t=>t.players===n))])),
    initial:Object.fromEntries([...Map.groupBy(seats,t=>t.paid[0].mode)].map(([k,g])=>[k,{n:g.length,won:count(g,t=>t.first)}]))}
  assert.equal(summary.distinct,summary.totals.different-summary.before.different)
  assert.equal(pending.length+rescued.length,plan.tasks.length)
  const trials=[['batch','map','seat','n','reason','parentHash','explore','collision','opener','start','first','next',
    'delay','outcome','firstStrike','kills','alive','won','timeout','rounds','losses','duplicate','hash','arm','link']]
  const board=[['batch','map','seat','reason','attempts','newTraces','firstWin','best','rounds','losses','link']]
  for(const v of seats){
    const {i,index,seat,first,paid}=v,best=rows.find(t=>id(t)===id(v)).best
    assert.equal(paid.length,Math.max(plan.min,first??plan.max))
    assert.equal(!!best,!!first)
    board.push([index,i,seat,paid[0].mode,paid.length,count(paid,t=>!t.duplicate),first,best?.arm,best?.result.rounds,best?.result.losses,best?.link])
    for(const t of paid){
      const {q,report:r,result:g}=t
      trials.push([index,i,seat,t.n,t.mode,t.source,+t.explore,+t.collision,q.arm,q.start,q.first,q.next,q.delay,
        reason(r),r.hit,r.kills,r.alive,+g.win,+g.timeout,g.rounds,g.losses,t.duplicate,g.hash,t.arm,t.link])
    }
  }
  for(const [k,v] of Object.entries({rows,games,pending,rescued,seats}))write(dir,k,v,verify)
  summary.files={attempts:table(dir,'attempts',trials,verify),seats:table(dir,'seats',board,verify)}
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
  return summary
}
export async function run(verify=false){
  const db=prepare(),{dir,key,plan}=db
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.tasks.map((_,idx)=>({dir,key,idx,verify:closed}))
    console.log(JSON.stringify({key,seats:jobs.length,min:plan.min,max:plan.max,threads:4,pid:process.pid}))
    const seats=await batch(url,tag,jobs,null,4)
    return publish(db,seats,closed)
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
