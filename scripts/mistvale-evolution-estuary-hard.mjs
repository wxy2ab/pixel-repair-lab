// Native search harness. Only completed training episodes enter the
// planner. Each replay regenerates opponents and the complete board.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {native,game,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,parent,pinned,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {totals} from './mistvale-evolution-cairn-cycle.mjs'
import {fold} from './mistvale-evolution-cairn-expand.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'

export const source='f6ddcfb6ddfbe243ddaaff8404dbddfb157d54505c048b8d8c3f1eda6f83adc9'
export const root=join(home,'../estuary-hard')
export const id=t=>t.i+'/'+t.seat
export function oldBook(){
  const dir=join(home,'deepen',source),out=join(dir,'budget-64')
  const plan=get(dir,'plan'),summary=get(out,'summary'),rows=get(out,'rows'),games=get(out,'games')
  const pending=get(out,'pending'),seats=get(out,'seats')
  assert.deepEqual([digest(plan),plan.weights,plan.engine,plan.split,summary.key,summary.rows,summary.games],
    [source,pinned,environment(),'search',source,digest(rows),digest(games)])
  assert.deepEqual(pending,rows.filter(t=>!t.best))
  assert.deepEqual([rows.length,pending.length],[324,17])
  assert.deepEqual(seats.flatMap(t=>t.current),games)
  const tasks=pending.map(t=>{
    const g=seats.find(e=>id(e)===id(t)),{map,seat,combat}=plan.tasks[g.index]
    assert.ok(map.i===t.i&&seat===t.seat&&map.index===t.index&&g.current.length===64&&map.config.victory==='leaders')
    return {map,seat,combat,prior:g.current}
  })
  return {tasks,rows,risk:plan.risk,source}
}
export function load(key){
  const dir=join(root,key),p=get(dir,'plan'),s=get(dir,'summary'),rows=get(dir,'rows'),games=get(dir,'games')
  assert.deepEqual([digest(p),s.key,s.rows,s.games,p.engine,p.split,p.weights],
    [key,key,digest(rows),digest(games),environment(),'search',pinned])
  return {rows,games,p,s}
}
export function chain(keys){
  const start=oldBook()
  let {rows}=start
  for(const key of keys){
    const g=load(key)
    assert.equal(g.p.parent,digest(rows))
    for(const task of start.tasks)task.prior.push(...g.games.filter(t=>t.i===task.map.i&&t.seat===task.seat))
    rows=g.rows
  }
  const todo=new Set(rows.filter(t=>!t.best).map(id))
  const tasks=start.tasks.filter(t=>todo.has(t.map.i+'/'+t.seat))
  assert.equal(tasks.length,todo.size)
  return {...start,tasks,rows}
}
export async function search({url,main,keys=[],round,menu,drive,stop=Infinity}){
  const script=basename(url.pathname)
  const revision=version([...sources(script)])
  const tag='estuary-hard/'+revision
  if(!isMainThread&&workerData===tag){
    const M=native(),weights=parent()
    installKnownForts(M)
    let plan,risk
    return batch(url,tag,null,({dir,key,index,verify})=>{
      if(!plan){
        plan=get(dir,'plan')
        assert.deepEqual([digest(plan),plan.revision,plan.weights,plan.engine],[key,revision,digest(weights),environment()])
        const r=join(home,'fit',plan.risk)
        risk=get(r,'model')
        assert.equal(digest(risk),get(r,'summary').model)
      }
      const {map,seat,combat,choices}=plan.tasks[index],i=map.i
      const out=[]
      for(const [n,q] of choices.entries()){
        const arm='estuary-'+round+'-'+(n+1)+'-'+digest(q).slice(0,12)
        const play=()=>game(M,weights,map,seat,(M,ctx,spec,record)=>drive(M,ctx,spec,record,risk,q))
        const file=path(dir,map,seat,arm),fresh=!existsSync(file)
        if(fresh){
          assert.ok(!verify,'Missing sealed simulation')
          const one=play(),receipt=check(M,map,one,seat)
          const request=digest([key,i,map.terrain,seat,arm])
          compress(file,{request,one,receipt,link:digest([request,one,receipt])})
        }
        const {one,link,receipt}=verified(dir,key,map,seat,arm),d=one.data
        if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
        assert.deepEqual([d.combat,receipt.n,receipt.hash],[combat,d.trace.length,d.hash])
        const report=metrics(M,map,d,seat,arm),result=terminal(d,seat)
        assert.deepEqual([report.hash,report.won],[result.hash,result.win])
        if(result.win){
          assert.deepEqual(d.repairs,[])
          assert.equal(digest(one),digest(play()))
          console.log('won',i,seat,arm,result.rounds)
        }
        out.push({i,index:map.index,seat,n:n+1,arm,q,result,report,link,repairs:d.repairs.length})
        if(out.length>=plan.stop&&out.some(t=>t.result.win))break
      }
      return out
    })
  }
  if(!main||!isMainThread)return
  const {rows,risk,tasks:pending}=chain(keys)
  const tasks=pending.map(({map,seat,combat,prior})=>{
    const choices=menu(prior)
    assert.ok(choices.length&&choices.length===new Set(choices.map(q=>digest(q))).size)
    return {map,seat,combat,choices}
  })
  const plan={revision,script,round,source,keys,parent:digest(rows),split:'search',engine:environment(),weights:pinned,risk,
    stop:Number.isFinite(stop)?stop:Number.MAX_SAFE_INTEGER,tasks}
  const key=digest(plan),dir=join(root,key)
  const closed=process.argv.includes('--verify')||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    console.log({key,round,tasks:tasks.length,pid:process.pid})
    const jobs=tasks.map((_,index)=>({dir,key,index,verify:closed}))
    const raw=(await batch(url,tag,jobs,null,3)).flat()
    const {rows:after,games}=fold(rows,raw)
    const pending=after.filter(t=>!t.best),saved=after.filter((t,j)=>t.best&&!rows[j].best)
    for(const [j,t] of rows.entries())if(t.best)assert.deepEqual(after[j],t)
    const unique=games.filter(t=>!t.duplicate)
    const summary={key,round,keys,source,rows:digest(after),games:digest(games),before:totals(rows),totals:totals(after),
      completeMaps:[...Map.groupBy(after,t=>t.i).values()].filter(g=>g.every(t=>t.best)).length,
      played:games.length,checked:games.length,repeatWins:games.filter(t=>t.result.win).length,distinct:unique.length,
      repairs:games.reduce((n,t)=>n+t.repairs,0),saved:saved.map(id),pending:pending.map(id)}
    assert.equal(summary.totals.different-summary.before.different,unique.length)
    for(const [k,v] of Object.entries({rows:after,games,pending,saved}))write(dir,k,v,closed)
    summary.csv=table(dir,'seats',[['batch','map','seat','players','attempts','distinct','best','rounds','losses','link'],
      ...after.map(t=>[t.index,t.i,t.seat,t.players,t.attempts,t.distinct,t.best?.arm,t.best?.result.rounds,t.best?.result.losses,t.best?.link])],closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
