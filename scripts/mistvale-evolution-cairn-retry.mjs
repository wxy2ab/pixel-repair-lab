// Spend extra simulations only after an observed role conflict or stall.
// Selection sees the original own actions; no opponent move is replayed
// into the new branch, and a second failure cannot overwrite a victory.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,game,control,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {pinned,home,get,parent,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'
import {recipes,blend} from './mistvale-evolution-cairn-blend.mjs'
import {evolve} from './mistvale-evolution-cairn-roll.mjs'
import {handoff} from './mistvale-evolution-cairn-duty.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-cairn-retry.mjs')])
const tag='cairn/retry/'+revision
export function stalled(one,seat){
  const turns=one.data.trace.filter(([k])=>k===seat)
  const last=turns.at(-1)?.[1]??0,rounds=one.data.result.rounds
  const active=turns.filter(([,r,a])=>a.kind!=='end').at(-1)?.[1]??0
  const guards=new Set(),conflicts=[]
  for(const e of one.orders[seat]){
    if(e.stage==='command/shelter'&&['screen','blessing'].includes(e.why))guards.add([e.round,e.action.id].join('/'))
    if(e.stage==='command/sally'&&!e.seen&&guards.has([e.round-1,e.actor].join('/'))&&!conflicts.includes(e.round))conflicts.push(e.round)
  }
  return {last,active,idle:last-active,alive:last>=rounds-1,conflicts}
}
const branches={relay:{guard:true},wait:{watch:true},scout:{late:'scout'},return:{late:'return'},split:{late:'split'},
  combined:{guard:true,late:'split'},patient:{watch:true,late:'return'}}
export function diagnose(candidates){
  // One source per physical seat. Prefer the same ordered family when
  // both executions qualify, even if their other results differ.
  return candidates.find(t=>t.conflicts.length||t.idle>=4||t.alive&&t.timeout)
}
export async function problemSet(last){
  const training=await evolve(last,{verify:true,inspect:true})
  const {key}=get(training.dir,'plan').parents.at(-1)
  const dir=join(home,'series',key),batch=get(dir,'plan'),rows=get(dir,'rows'),tasks=[]
  assert.equal(batch.split,'search')
  assert.equal(batch.maps.at(-1).index,last)
  for(const {i,seat,results,links} of rows){
    const map=batch.maps.find(m=>m.i===i)
    const candidates=['hold','mix'].map(arm=>{
      const {one,link}=verified(dir,key,map,seat,arm)
      assert.equal(link,links[arm])
      return {arm,...stalled(one,seat),timeout:results[arm].timeout}
    })
    const chosen=diagnose(candidates)
    if(!chosen)continue
    tasks.push({map,seat,source:chosen,link:links[chosen.arm],original:results[chosen.arm],already:Object.values(results).some(r=>r.win)})
  }
  return {last,key,tasks}
}

export function change(before,after,seat){
  let j=0
  for(;j<before.length&&j<after.length&&digest(before[j])===digest(after[j]);j++){}
  if(j===before.length&&j===after.length)return null
  assert.equal(before[j]?.[0],seat)
  assert.equal(after[j]?.[0],seat)
  assert.equal(before[j][1],after[j][1])
  return {offset:j,round:after[j][1],before:before[j][2],after:after[j][2]}
}
if(!isMainThread&&workerData===tag){
  const M=native(),weights=parent(),risk=model(63)
  installKnownForts(M)
  let plan
  batch(url,tag,null,({key,dir,idx,arm,verify,rerun})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision,plan.risk,plan.weights,plan.branches],[key,revision,risk.key,pinned,branches])
    }
    const {map,seat,source,link:prior}=plan.group.tasks[idx]
    const prev=verified(join(home,'series',plan.group.key),plan.group.key,map,seat,source.arm)
    assert.equal(prev.link,prior)
    const q=branches[arm],recipe=recipes[source.arm]
    const play=()=>game(M,weights,map,seat,(P,ctx,spec,record)=>{
      const base=control(P,ctx,spec)
      const config=q.watch?{...recipe,attack:recipes.watch.attack}:recipe
      const turn=(q.guard?handoff:blend)(P,ctx,spec,record,base,risk.m,config)
      return q.late?rebuild(P,ctx,turn,record,repairs[q.late]):turn
    })
    const file=path(dir,map,seat,arm)
    if(!existsSync(file)){
      assert.ok(!verify)
      const request=digest([key,map.i,map.terrain,seat,arm]),one=play(),receipt=check(M,map,one,seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,link,receipt}=verified(dir,key,map,seat,arm),d=one.data
    assert.deepEqual(check(M,map,one,seat),receipt)
    assert.deepEqual(d.repairs,[])
    assert.equal(d.combat,prev.one.data.combat)
    if(rerun)assert.equal(digest(one),digest(play()))
    return {idx,arm,link,...stalled(one,seat),result:terminal(d,seat),
      change:change(prev.one.data.trace,d.trace,seat),
      moves:one.orders[seat].filter(e=>e.stage==='command/rebuild').map(e=>[e.round,e.why,e.action.kind])}
  })
}
export async function retryBlock(last,verify=false,rerun=false){
  const group=await problemSet(last)
  const plan={revision,engine:environment(),weights:pinned,risk:model(63).key,group,branches}
  const key=digest(plan),dir=join(home,'retry',key)
  const closed=verify||rerun||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const tasks=group.tasks.flatMap((_,idx)=>Object.keys(branches).map(arm=>({key,dir,arm,idx,verify:closed,rerun})))
    console.log(JSON.stringify({key,last,n:tasks.length}))
    const games=tasks.length?await batch(url,tag,tasks,null,Number(process.env.CAIRN_THREADS||3)):[]
    const rows=group.tasks.map(({map,seat,source,already,original},j)=>{
      const trials=games.filter(g=>g.idx===j)
      const wins=trials.filter(g=>g.result.win).map(g=>g.arm)
      const paths=new Set(trials.map(g=>g.result.hash))
      paths.delete(original.hash)
      return {i:map.i,seat,source,already,original,wins,distinct:paths.size,novel:!!wins.length&&!already,
        first:trials.map(g=>[g.arm,g.change?.round??null,g.result.rounds,g.idle,g.result.timeout])}
    })
    const summary={key,links:digest(games),hash:digest(rows),n:rows.length,
      solved:rows.filter(t=>t.wins.length).length,novel:rows.filter(t=>t.novel).length,
      arms:Object.fromEntries(Object.keys(branches).map(a=>{
        const ts=games.filter(g=>g.arm===a)
        return [a,{changed:ts.filter(t=>t.change).length,wins:ts.filter(t=>t.result.win).length,
          timeout:ts.filter(t=>t.result.timeout).length,idle:ts.filter(t=>t.idle>=4).length}]
      }))}
    for(const [k,v] of Object.entries({rows,games,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify(summary))
    return {key,rows,summary}
  }finally{release()}
}
if(isMainThread&&import.meta.main)await retryBlock(Number(process.argv[2]),process.argv.includes('--verify'),process.argv.includes('--rerun'))
