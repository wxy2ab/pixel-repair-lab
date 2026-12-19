import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {incumbent} from './mistvale-evolution-tideline-race.mjs'
import {training,indices} from './mistvale-evolution-inlet-training.mjs'
import {rank,nextExtra} from './mistvale-evolution-inlet-flow.mjs'
import {allocate,controller} from './mistvale-evolution-inlet-roster.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-loop.mjs')])
const tag='inlet-loop/'+revision
export function setup(){
  const {key:bank,maps}=training(),player=incumbent()
  const trained='3defc827413211e1d283cfc90f33ac5f4945f9b2edb4792d376d0e378bc6ece2'
  const model=get(join(home,'fit',trained),'model')
  assert.equal(digest(model),'478418a767c4a3953ce548d12fa2c8f306dafe7dedfa64870d44b0f04a910985')
  const config={bank,trained,player,model,revision,opponent,engine:environment(),split:'search'}
  const key=digest(config)
  return {key,maps,config,dir:join(home,'loop',key)}
}
export function explore(state,task,seat,fog,run){
  const {group,active,calendar,ref}=task
  assert.notEqual(active,calendar)
  const prior=run(active),first=run(calendar)
  const {arm,scores}=rank(state,{group,calendar,seat,fog},prior,first)
  assert.ok(arm&&arm!==calendar&&arm!==active)
  const second=run(arm),trials=[calendar,arm]
  const duplicate=new Set([prior.hash,first.hash,second.hash]).size<3
  if(state.diagnosis!=='regular'&&(duplicate||![prior,first,second].some(t=>t.win))){
    const extra=nextExtra(state,[active,ref,...trials],prior)
    if(extra){trials.push(extra);run(extra)}
  }
  return {trials,scores,duplicate}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  let plan
  batch(url,tag,null,({key,dir,j,verify,again})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.config.revision,plan.config.split],[key,revision,'search'])
    }
    const task=plan.tasks[j],{i,group,ref}=task
    const map=plan.maps.find(t=>t.i===i),{config:{fog},players,index}=map
    const baseline=runOne(M,mask,map,null,'base',dir,key,null,verify,again)
    return map.seats.map(seat=>{
      const results={base:terminal(baseline.one.data,seat)},links={base:baseline.link}
      function run(arm){
        if(results[arm])return results[arm]
        const driver=controller(group,arm,plan.config)
        const {one,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,again)
        assert.equal(one.data.combat,baseline.one.data.combat)
        for(const {offset,round,action} of one.orders[seat])
          assert.deepEqual(one.data.trace[offset],[seat,round,action])
        links[arm]=link
        return results[arm]=terminal(one.data,seat)
      }
      run(ref)
      const search=explore(plan.states[group],task,seat,fog,run)
      return {...task,index,players,seat,fog,...search,results,links}
    })
  })
}
export function summarize(rows){
  const count=f=>rows.filter(f).length
  const gain=(t,arms)=>arms.some(a=>improves(t.results[t.active],t.results[a]))
  const sample=rows.map(({i,seat,players,results:r,active,ref,calendar})=>({
    i,seat,players,results:{base:r.base,reference:r[ref],player:r[active],scheduled:r[calendar]}
  }))
  const games=rows.reduce((n,t)=>n+Object.keys(t.links).length-Number(t.seat!==0),0)
  return {hash:digest(rows),games,seats:rows.length,extra:count(t=>t.trials.length>2),
    duplicate:count(t=>t.duplicate),first:count(t=>gain(t,[t.calendar])),
    two:count(t=>gain(t,t.trials.slice(0,2))),allTries:count(t=>gain(t,t.trials)),
    rescued:count(t=>!t.results[t.active].win&&gain(t,t.trials)),
    improvedWin:count(t=>t.results[t.active].win&&gain(t,t.trials)),
    unsolved:count(t=>!Object.values(t.results).some(r=>r.win)),
    ...report(sample,['base','reference','player','scheduled'])}
}
export async function loop(through,verify=false,again=false){
  assert.ok(indices.includes(through))
  const {key:series,dir:root,config,maps}=setup()
  const done=verify?()=>{}:lock(root)
  console.log(JSON.stringify({series,through,verify,again}))
  try{
    write(root,'config',config,verify)
    const history=[]
    let previous=series
    for(const index of indices){
      if(index>through)break
      const block=maps.filter(m=>m.index===index)
      const plan={series,config,index,previous,maps:block,...allocate(block,index,history)}
      const key=digest(plan),dir=join(root,String(index),key)
      const closed=verify||existsSync(join(dir,'summary.json'))
      const deployed=Object.fromEntries(Object.entries(plan.states).filter(([,s])=>s.active!==s.ref).map(([g,s])=>[g,s.active]))
      console.log(JSON.stringify({index,key,deployed}))
      write(dir,'plan',plan,closed)
      let rows
      if(closed&&!verify)rows=get(dir,'rows')
      else{
        const jobs=plan.tasks.map((_,j)=>({j,key,dir,verify:closed,again}))
        const cost=t=>{const m=block.find(m=>m.i===plan.tasks[t.j].i)
          return m.players*10+(m.config.victory==='eliminate'?5:0)+m.config.size}
        jobs.sort((a,b)=>cost(b)-cost(a))
        rows=(await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||5))).flat()
        rows.sort((a,b)=>a.i-b.i||a.seat-b.seat)
      }
      assert.equal(rows.length,108)
      const summary={index,key,previous,deployed,...summarize(rows)}
      write(dir,'rows',rows,closed)
      write(dir,'summary',summary,closed)
      previous=digest(summary)
      write(root,'batch-'+index,{key,previous},verify)
      history.push(...rows)
      console.log(JSON.stringify({index,wins:summary.all.arms,improved:summary.allTries,rescued:summary.rescued,unsolved:summary.unsolved}))
    }
    if(through===indices.at(-1)){
      const result={series,previous,...summarize(history),next:allocate(maps.slice(-36).map(m=>({...m,index:through+1})),through+1,history).states}
      write(root,'summary',result,verify)
    }
  }finally{done()}
}
if(import.meta.main&&isMainThread){
  const again=process.argv.includes('--rerun')
  await loop(Number(process.argv[2]??210),again||process.argv.includes('--verify'),again)
}
