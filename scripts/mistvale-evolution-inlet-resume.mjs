import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {setup as original,explore,summarize} from './mistvale-evolution-inlet-loop.mjs'
import {allocate,controller} from './mistvale-evolution-inlet-roster.mjs'
import {progress,audit} from './mistvale-evolution-inlet-progress.mjs'
import {learn,replace} from './mistvale-evolution-inlet-redirect.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {branches} from './mistvale-evolution-inlet-field.mjs'
import {prepare,openings} from './mistvale-evolution-tideline-march.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'
import {indices} from './mistvale-evolution-inlet-training.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-resume.mjs')])
const redirect='77ee87713e359ddf4ea3b4513c133e423ba0795f4328209b4dc2e753b6a97e59'
const interrupted='a91959db4ede4496f48df42a58d5a82eb2c5e106f509213f73bde7566488f1be'
const tag='inlet-resume/'+revision
const count=(xs,f)=>xs.filter(f).length
// Carry the three completed training batches as priors only. No game
// generated under the old observer enters the new evaluation totals.
export function start(){
  const {key:parent,config,maps,dir}=original()
  const completed=progress(183)
  assert.equal(completed.stages.length,3)
  const old=join(home,'redirect',redirect)
  assert.equal(digest(get(old,'manifest')),redirect)
  const history=[],extra=[],prior=[]
  for(const {index} of completed.stages){
    const stamp=get(dir,'batch-'+index),r=get(old,'batch-'+index)
    const d=join(old,String(index),r.key)
    const rows=get(d,'rows'),p=get(d,'plan')
    assert.deepEqual([digest(p),p.stamp,p.series,digest(rows),r.index],[r.key,stamp,parent,r.hash,index])
    history.push(...get(join(dir,String(index),stamp.key),'rows'))
    extra.push(...rows)
    prior.push({index,stamp,redirect:r.key,hash:r.hash})
  }
  const frozen=get(join(dir,'184',interrupted),'plan')
  assert.equal(digest(frozen),interrupted)
  const first=allocate(maps.filter(m=>m.index===184),184,history)
  assert.deepEqual(first,{states:frozen.states,tasks:frozen.tasks})
  const manifest={revision,parent,interrupted,prior,config,first:184,through:210,split:'search'}
  const series=digest(manifest)
  return {series,manifest,maps,history,extra,root:join(home,'resume',series)}
}
export function rankings(extra){
  return Object.fromEntries([3,4].map(n=>[n,{
    true:learn(extra,n,true),false:learn(extra,n,false)
  }]))
}
export function stagePlan(run,index,previous){
  const {series,manifest:{config},maps,history,extra}=run
  const block=maps.filter(m=>m.index===index)
  return {series,revision,config,previous,index,maps:block,rankings:rankings(extra),...allocate(block,index,history)}
}
export function unreachable(active,players,gate,arm){
  return active==='prior'&&players>2&&gate===false&&arm!=='prior'&&(arm==='selector'||branches.includes(arm))
}
export function redirectPlan(t,gate,ranks){
  if(t.active!=='prior'||t.players<3||gate!==false)return t.trials.slice()
  const next=replace(t.trials,false,t.active,ranks[t.players][t.results.prior.win])
  assert.equal(new Set(next).size,t.trials.length)
  return next
}
function adjusted(t){
  const prior=t.results[t.active],combined={...t.results,...t.extra}
  const gain=xs=>xs.some(a=>improves(prior,combined[a]))
  const distinct=xs=>new Set([prior.hash,...xs.map(a=>combined[a].hash)]).size-1
  return {before:gain(t.trials),after:gain(t.routes),distinct:distinct(t.routes),old:distinct(t.trials),
    covered:Object.values(combined).some(r=>r.win),won:prior.win}
}
export function totals(rows){
  const main=summarize(rows),stats=rows.map(adjusted)
  assert.ok(stats.every(r=>!r.before||r.after))
  const games=rows.reduce((n,t)=>n+new Set([...Object.values(t.links),...Object.values(t.extraLinks)]).size-Number(t.seat!==0),0)
  const reused=rows.reduce((n,t)=>n+t.aliases.length,0)
  const replacements=rows.reduce((n,t)=>n+Object.keys(t.extra).length,0)
  assert.equal(games,main.games-reused+replacements)
  return {control:main,games,reused,replacements,redirected:count(rows,t=>t.aliases.length),
    improved:count(stats,t=>t.after),rescued:count(stats,t=>t.after&&!t.won),
    improvedWin:count(stats,t=>t.won&&t.after),unsolved:count(stats,t=>!t.covered),
    added:count(stats,t=>t.after&&!t.before),newTraces:stats.reduce((n,t)=>n+t.distinct-t.old,0)}
}
export function validate(rows,plan){
  audit(rows,plan)
  for(const t of rows){
    const routes=redirectPlan(t,t.gate,plan.rankings)
    assert.deepEqual(t.routes,routes)
    const expected=t.trials.filter(a=>unreachable(t.active,t.players,t.gate,a))
    assert.deepEqual(t.aliases,expected)
    for(const a of expected)assert.deepEqual([t.results[a],t.links[a]],[t.results.prior,t.links.prior])
    const more=routes.filter(a=>!t.trials.includes(a))
    assert.deepEqual(Object.keys(t.extra),more)
    assert.deepEqual(Object.keys(t.extraLinks),more)
    assert.equal(more.length,expected.length)
  }
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=protectedView(M)
  let plan
  batch(url,tag,null,({key,dir,j,verify,again})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision,plan.config.split],[key,revision,'search'])
    }
    const task=plan.tasks[j],{i,group,ref,active}=task
    const map=plan.maps.find(t=>t.i===i),{config:{fog},players,index}=map
    const baseline=runOne(M,mask,map,null,'base',dir,key,null,verify,again)
    return map.seats.map(seat=>{
      const results={base:terminal(baseline.one.data,seat)},links={base:baseline.link},aliases=[]
      let gate=null
      function play(arm,driver,store){
        const {one,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,again)
        assert.equal(one.data.combat,baseline.one.data.combat)
        for(const {offset,round,action} of one.orders[seat])
          assert.deepEqual(one.data.trace[offset],[seat,round,action])
        if(arm==='prior'&&players>2)gate=one.observations.some(e=>e.value.stage==='decision')
        store[arm]=link
        return terminal(one.data,seat)
      }
      function run(arm){
        if(results[arm])return results[arm]
        if(unreachable(active,players,gate,arm)){
          // This controller is literally the same until the kill event.
          aliases.push(arm)
          links[arm]=links.prior
          return results[arm]=results.prior
        }
        return results[arm]=play(arm,controller(group,arm,plan.config),links)
      }
      run(ref)
      const search=explore(plan.states[group],task,seat,fog,run)
      const row={...task,index,players,seat,fog,...search,results,links,gate,aliases}
      const routes=redirectPlan(row,gate,plan.rankings),extra={},extraLinks={}
      for(const arm of routes)if(!results[arm]){
        assert.ok(openings[arm]?.start)
        extra[arm]=play(arm,(P,ctx,base,note)=>prepare(P,ctx,base,note,openings[arm],plan.config.player),extraLinks)
      }
      return {...row,routes,extra,extraLinks}
    })
  })
}
export function append(run,rows){
  run.history.push(...rows)
  for(const t of rows)if(t.aliases.length)run.extra.push({players:t.players,prior:t.results.prior,extra:t.extra})
}
export async function resume(through=210,mode='train'){
  assert.ok(indices.includes(through)&&through>=184)
  assert.ok(['train','verify','rerun','status'].includes(mode))
  const status=mode==='status',again=mode==='rerun',verify=again||mode==='verify'
  const run=start(),{series,manifest,root}=run
  const done=mode!=='train'?()=>{}:lock(root)
  console.log(JSON.stringify({series,mode,through}))
  try{
    write(root,'config',manifest,status||verify)
    let previous=series
    const current=[]
    for(let index=184;index<=through;index++){
      if(status&&!existsSync(join(root,'batch-'+index+'.json')))break
      const plan=stagePlan(run,index,previous),key=digest(plan),dir=join(root,String(index),key)
      const closed=status||verify||existsSync(join(dir,'summary.json'))
      const deployed=Object.fromEntries(Object.entries(plan.states).filter(([,s])=>s.active!==s.ref).map(([g,s])=>[g,s.active]))
      if(!status)console.log(JSON.stringify({index,key,deployed}))
      write(dir,'plan',plan,closed)
      let rows
      if(closed&&!verify)rows=get(dir,'rows')
      else{
        const jobs=plan.tasks.map((task,j)=>({key,dir,j,verify:closed,again}))
        const cost=t=>{
          const m=plan.maps.find(m=>m.i===plan.tasks[t.j].i)
          return m.players*10+(m.config.victory==='eliminate'?5:0)+m.config.size
        }
        jobs.sort((a,b)=>cost(b)-cost(a))
        rows=(await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||6))).flat()
        rows.sort((a,b)=>a.i-b.i||a.seat-b.seat)
      }
      validate(rows,plan)
      const summary={index,key,previous,deployed,...totals(rows)}
      write(dir,'rows',rows,closed)
      write(dir,'summary',summary,closed)
      previous=digest(summary)
      write(root,'batch-'+index,{key,previous},status||verify)
      current.push(...rows)
      append(run,rows)
      const {control,previous:chain,...s}=summary
      console.log(JSON.stringify({...s,wins:Object.values(control.all.arms).map(t=>t.wins)}))
    }
    if(current.length&&(status||through===210)){
      const summary={series,previous,through:current.at(-1).index,...totals(current)}
      if(!status)write(root,'summary',{...summary,next:stagePlanForTraining(run)},verify)
      console.log(JSON.stringify({seats:current.length,games:summary.games,through:summary.through,
        arms:summary.control.all.arms,improved:summary.improved,rescued:summary.rescued,added:summary.added}))
    }
  }finally{done()}
}
function stagePlanForTraining(run){
  const maps=run.maps.slice(-36).map(m=>({...m,index:211}))
  return {states:allocate(maps,211,run.history).states,rankings:rankings(run.extra)}
}
if(import.meta.main&&isMainThread)await resume(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'train')
