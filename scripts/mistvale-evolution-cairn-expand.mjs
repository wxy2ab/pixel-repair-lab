// Search-only extension of a frozen Cairn cycle. Every Delta execution is
// replayed from a fresh board, including the ones after a successful branch.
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
import {merge,totals} from './mistvale-evolution-cairn-cycle.mjs'
import {scripts,policy} from './mistvale-evolution-delta-policy.mjs'

export const source='351fa8e881d1e3fc678dbe169d65a999ad82d893ceb121d086f6d2d31c4ea6bf'
const url=new URL(import.meta.url)
const revision=version([url.href,...sources('mistvale-evolution-delta-policy.mjs'),...sources('mistvale-evolution-truce-play.mjs'),
  ...['known-forts','toll-eval-control','cairn-arena','cairn-cycle','cairn-rank','fork-play','toll-archive'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='cairn-expand/'+revision
export const arms=Object.keys(scripts)
const id=t=>t.i+'/'+t.seat
const pendingRows=rows=>rows.filter(t=>!t.best).map(({index,i,seat,players,fog,choices})=>({index,i,seat,players,fog,
  attempts:choices.map(t=>({arm:t.arm,link:t.link}))}))
export function prepare(){
  const before=join(home,'cycle',source)
  const old=get(before,'plan'),rows=get(before,'rows'),pending=get(before,'pending'),s=get(before,'summary')
  assert.deepEqual([digest(old),old.split,s.key,digest(rows),rows.length,pending.length],[source,'search',source,s.hash,324,133])
  assert.deepEqual(pending,pendingRows(rows))
  assert.equal(arms.length,6)
  const engine=environment(),boards=new Map()
  for(const {source:key,through} of old.parents){
    const dir=join(home,'series',key),p=get(dir,'plan')
    assert.deepEqual([digest(p),p.split,p.weights,p.engine],[key,'search',pinned,engine])
    for(const map of p.maps){
      assert.ok(map.index>=64&&map.index<=81&&map.index<=through&&map.index>through-6)
      assert.ok(!boards.has(map.i))
      assert.equal(map.config.victory,'leaders')
      assert.ok(!map.config.townLimits?.actions)
      boards.set(map.i,{map,key,dir})
    }
  }
  assert.equal(boards.size,108)
  const cache=new Map()
  const tasks=pending.map(t=>{
    const {map,key,dir}=boards.get(t.i),row=rows.find(u=>id(t)===id(u))
    assert.ok(map.index===t.index&&map.seats.includes(t.seat)&&!row.best)
    if(!cache.has(t.i))cache.set(t.i,verified(dir,key,map,null,'base'))
    const anchor=cache.get(t.i),d=anchor.one.data
    assert.equal(anchor.link,t.attempts[0].link)
    assert.deepEqual(terminal(d,t.seat),row.base)
    const j=d.trace.findIndex(([k,r])=>k===t.seat&&r>=4),offset=j<0?d.trace.length:j
    return {map,seat:t.seat,source:key,base:anchor.link,combat:d.combat,offset,prefix:digest(d.trace.slice(0,offset))}
  })
  const plan={revision,engine,weights:pinned,split:'search',source,parentHash:s.hash,scripts,tasks}
  const key=digest(plan),dir=join(home,'expand',key)
  return {plan,key,dir,rows}
}

if(!isMainThread&&workerData===tag){
  const M=native(),weights=parent()
  installKnownForts(M)
  let plan
  await batch(url,tag,null,({key,dir,idx,arm,verify,rerun})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision,plan.weights,plan.scripts],[key,revision,digest(weights),scripts])
    }
    const {map,seat,combat,prefix,offset}=plan.tasks[idx]
    const play=()=>game(M,weights,map,seat,(P,ctx,spec,record)=>
      policy(P,ctx,control(P,ctx,spec),record,()=>arm))
    const file=path(dir,map,seat,arm),fresh=!existsSync(file)
    if(fresh){
      assert.ok(!verify)
      const one=play(),receipt=check(M,map,one,seat),request=digest([key,map.i,map.terrain,seat,arm])
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,receipt,link}=verified(dir,key,map,seat,arm),d=one.data
    if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
    if(rerun)assert.equal(digest(one),digest(play()))
    assert.deepEqual([d.combat,digest(d.trace.slice(0,offset))],[combat,prefix])
    assert.equal(receipt.hash,d.hash)
    assert.equal(receipt.n,d.trace.length)
    const commands=one.orders[seat].filter(e=>e.stage==='command/delta')
    return {idx,index:map.index,i:map.i,seat,arm,link,result:terminal(d,seat),repairs:d.repairs.length,
      first:commands[0]?.round??null,moves:commands.length,shots:commands.filter(t=>t.action.kind==='attack').length}
  })
}

export function fold(rows,extra){
  const groups=Map.groupBy(extra,id),expanded=[]
  const merged=rows.map(row=>{
    const trials=groups.get(id(row))
    if(!trials)return row
    assert.equal(row.best,null)
    const seen=new Map(row.choices.map(t=>[t.result.hash,t]))
    const choices=row.choices.slice()
    for(const t of trials){
      const prior=seen.get(t.result.hash),entry={arm:'delta/'+t.arm,link:t.link,result:t.result}
      if(prior)assert.deepEqual(prior.result,t.result)
      else seen.set(t.result.hash,entry)
      expanded.push({...t,duplicate:prior?.arm??null})
      choices.push(entry)
    }
    const results=Object.fromEntries(choices.map(t=>[t.arm,t.result])),links=Object.fromEntries(choices.map(t=>[t.arm,t.link]))
    const next=merge({...row,results,links})
    assert.equal(next.distinct,seen.size-1)
    return {...next,before:row.before}
  })
  return {rows:merged,games:expanded}
}
function publish(db,trials,options,verify){
  const {dir,key}=db,{rows,games}=fold(db.rows,trials)
  const pending=pendingRows(rows),rescued=rows.filter((r,j)=>r.best&&!db.rows[j].best)
  const boards=a=>[...Map.groupBy(a,t=>t.i).values()].filter(g=>g.every(t=>t.best)).length
  const summary={key,source,hash:digest(rows),links:digest(games),arms:options,added:games.length,
    repairs:games.reduce((n,g)=>n+g.repairs,0),distinct:games.filter(g=>!g.duplicate).length,
    rescued:rescued.length,before:totals(db.rows),totals:totals(rows),completeMaps:[boards(db.rows),boards(rows)],
    byPlayers:Object.fromEntries([2,3,4].map(n=>[n,totals(rows.filter(t=>t.players===n))])),
    byArm:Object.fromEntries(options.map(a=>{
      const g=games.filter(t=>t.arm===a),fresh=g.filter(t=>!t.duplicate)
      return [a,{n:g.length,won:g.filter(t=>t.result.win).length,newTraces:fresh.length,newWins:fresh.filter(t=>t.result.win).length,
        timeout:g.filter(t=>t.result.timeout).length}]
    }))}
  const output=options.length===arms.length?dir:join(dir,'first-'+options.length)
  assert.equal(games.length,options.length*db.plan.tasks.length)
  assert.equal(summary.totals.different-summary.before.different,summary.distinct)
  assert.equal(pending.length+rescued.length,db.plan.tasks.length)
  const seatTable=[['batch','map','seat','players','priorDistinct','plusDistinct','allDistinct','winningArms','best','rounds','losses','link']]
  for(const [j,row] of rows.entries()){
    const old=db.rows[j]
    if(old.best){assert.deepEqual(row,old);continue}
    const wins=row.choices.filter(t=>t.result.win)
    seatTable.push([row.index,row.i,row.seat,row.players,old.distinct+1,row.distinct-old.distinct,row.distinct+1,
      wins.map(t=>t.arm).join('|'),row.best?.arm,row.best?.result.rounds,row.best?.result.losses,row.best?.link])
  }
  const gameTable=[['batch','map','seat','arm','win','timeout','rounds','losses','hash','duplicateOf','link'],
    ...games.map(t=>[t.index,t.i,t.seat,t.arm,+t.result.win,+t.result.timeout,t.result.rounds,t.result.losses,t.result.hash,t.duplicate,t.link])]
  for(const [k,v] of Object.entries({rows,games,pending,rescued}))write(output,k,v,verify)
  summary.files={seats:table(output,'seats',seatTable,verify),attempts:table(output,'attempts',gameTable,verify)}
  write(output,'summary',summary,verify)
  console.log(JSON.stringify({key,added:summary.added,distinct:summary.distinct,rescued:summary.rescued,totals:summary.totals,repairs:summary.repairs}))
  return summary
}
export async function run({verify=false,rerun=false,threads=5}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=5)
  const db=prepare(),{key,dir,plan}=db,closed=verify||rerun||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const trials=[]
    for(let i=0;i<arms.length;i+=3){
      const group=arms.slice(i,i+3)
      const jobs=plan.tasks.flatMap((_,idx)=>group.map(arm=>({dir,key,idx,arm,verify:closed,rerun})))
      console.log(JSON.stringify({key,count:jobs.length,group,threads,pid:process.pid}))
      trials.push(...await batch(url,tag,jobs,null,threads))
      publish(db,trials,arms.slice(0,i+3),closed)
    }
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run({threads:Number(process.env.CAIRN_EXPAND_THREADS||5),
  verify:process.argv.includes('--verify'),rerun:process.argv.includes('--rerun')})
