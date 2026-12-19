// A finite SEARCH follow-up. Compare all siblings with the very same
// historical parent, then with the later incumbent held by the old queue.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,compress,environment} from './mistvale-evolution-jobs.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {revised} from './mistvale-evolution-inlet-polish-play.mjs'
import {improves,amend} from './mistvale-evolution-inlet-revisit-rank.mjs'
import {branch} from './mistvale-evolution-inlet-fastprefix.mjs'
import {source,end,inputs,inspect} from './mistvale-evolution-inlet-fastprefix-polish-input.mjs'

export const designs={
  162:[[19,'cover'],[19,'finish'],[19,'advance']],
  338:[[26,'cover'],[27,'cover'],[32,'cover']]
}
export function select(job,points){
  const {id,parent,attempts}=job
  const tried=new Set(attempts.map(t=>digest(t.edits)))
  const seen=new Set(attempts.filter(t=>t.from===parent.link).map(t=>digest([t.point.offset,t.action])))
  return designs[id].map(([round,method],k)=>{
    const {choices,...point}=points.find(t=>t.round===round)
    const {action}=choices.find(t=>t.method===method)
    const edits=amend(parent.edits,{round,method}),key=digest(edits),first=digest([point.offset,action])
    assert.ok(!tried.has(key)&&!seen.has(first),'Duplicate archived edits or identical first move')
    assert.notDeepEqual(action,point.was)
    tried.add(key)
    seen.add(first)
    return {label:'g'+id+'s'+(k+1),point,method,action,edits}
  })
}
function timer(){
  const t=performance.now(),cpu=process.cpuUsage()
  return ()=>{
    const {user,system}=process.cpuUsage(cpu)
    return {cpu:(user+system)/1000,wall:Math.round(performance.now()-t)}
  }
}
function prepare(M,mask,job){
  const {map,seat,group,arm,parent,id,attempts,baseline,latest,latestLink}=job
  const clock=timer(),points=inspect(M,mask,job),branches=select(job,points)
  return {setup:clock(),data:{id,i:map.i,group,seat,arm,players:map.players,fog:map.config.fog,
    terrain:map.terrain,label:parent.label,key:job.key,parent:parent.link,edits:parent.edits,
    attempts:attempts.map(t=>({link:t.link,from:t.from,edits:t.edits})),baseline,latest,latestLink,
    points:digest(points),branches}}
}
function simulate(M,mask,job,p,dir,key){
  const {map,seat,group,arm,parent,baseline,latest,attempts}=job
  const {label,edits,point:{offset,round},action}=p
  const clock=timer()
  let prefix
  const {one,proof,stats}=branch(M,mask,map,seat,{group,arm,edits},parent.one.data,offset,
    {audit:true,onCut:()=>{prefix=clock()}})
  const elapsed=clock()
  assert.equal(one.data.combat,parent.one.data.combat)
  assert.deepEqual(one.data.trace.slice(0,offset),parent.one.data.trace.slice(0,offset))
  assert.deepEqual(one.data.trace[offset],[seat,round,action])
  assert.notEqual(one.data.hash,baseline.hash)
  const replay=timer(),receipt=check(M,map,one,seat),validation=replay()
  assert.deepEqual([receipt.hash,receipt.repairs],[one.data.hash,0])
  const after=terminal(one.data,seat),improved=improves(baseline,after),beatLatest=improves(latest,after)
  const timing={prefix,elapsed,validation}
  const request=digest([key,map.i,map.terrain,seat,label]),link=digest([request,one,receipt])
  const file=path(dir,map,seat,label)
  if(!existsSync(file))compress(file,{request,one,receipt,link})
  const archived=verified(dir,key,map,seat,label)
  assert.equal(archived.link,link)
  let confirmed=null
  if(improved){
    // Independent opening reconstruction uses the original decision loop,
    // with neither an archived command nor a cut available to the engine.
    const play=timer()
    const fresh=game(M,mask,map,seat,revised(actor(group,arm,job.config),edits))
    timing.full=play()
    assert.deepEqual(fresh.data.trace,archived.one.data.trace)
    assert.equal(digest(fresh),digest(archived.one))
    const verify=timer(),checked=check(M,map,fresh,seat)
    timing.fullCheck=verify()
    assert.deepEqual(checked,archived.receipt)
    confirmed={one:digest(fresh),receipt:digest(checked),hash:checked.hash}
  }
  const duplicate=attempts.find(t=>t.after.hash===after.hash)?.link??null
  const row={key,id:job.id,label,from:parent.link,link,after,improved,beatLatest,confirmed,duplicate,
    stats,proof,repairs:receipt.repairs,timing}
  console.log(JSON.stringify({label,after,improved,beatLatest,duplicate,stats,timing}))
  return row
}
export function summarize(setup,rows){
  const better=rows.filter(t=>t.improved)
  const paired=better.filter(t=>t.confirmed)
  assert.equal(paired.length,better.length)
  const totals={}
  for(const metric of ['cpu','wall']){
    const sum=(mode,r=rows)=>r.reduce((s,t)=>s+t.timing[mode][metric],0)
    const prepare=setup.reduce((s,t)=>s+t[metric],0)
    const fast=sum('elapsed'),check=sum('validation'),full=sum('full',paired),again=sum('fullCheck',paired)
    totals[metric]={prepare,prefix:sum('prefix'),fast,check,pairedFast:sum('elapsed',paired),
      pairedCheck:sum('validation',paired),full,again,total:prepare+fast+check+full+again}
  }
  return {branches:rows.length,wins:rows.filter(t=>t.after.win).length,improved:better.length,
    beatLatest:rows.filter(t=>t.beatLatest).length,duplicate:rows.filter(t=>t.duplicate).length,
    actions:rows.reduce((n,t)=>n+t.after.actions,0),prefix:rows.reduce((n,t)=>n+t.proof.cut.offset,0),
    reused:rows.reduce((n,t)=>n+t.stats.reused,0),totals}
}
export function run(){
  const jobs=inputs()
  const revision=version([...sources('mistvale-evolution-inlet-fastprefix-polish.mjs')])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const prepared=jobs.map(t=>prepare(M,mask,t))
    const setup=prepared.map(t=>t.setup)
    const plan={revision,split:'search',source,through:449,end,engine:environment(),opponent,
      jobs:prepared.map(t=>t.data)}
    assert.equal(jobs.length,2)
    assert.equal(plan.jobs.flatMap(t=>t.branches).length,6)
    const key=digest(plan),dir=join(root,'training/mistvale/evolution/inlet-fastprefix/polish',key)
    write(dir,'plan',plan)
    console.log(JSON.stringify({key,setup,jobs:plan.jobs.map(t=>t.i)}))
    const rows=[]
    for(const [i,job] of jobs.entries()){
      const cuts=new Map()
      for(const p of plan.jobs[i].branches){
        const file=join(dir,p.label+'.json')
        let row
        if(existsSync(file)){
          row=get(dir,p.label)
          const previous=verified(dir,key,job.map,job.seat,p.label)
          assert.deepEqual([row.key,row.label,row.link,row.from],[key,p.label,previous.link,job.parent.link])
          assert.deepEqual(check(M,job.map,previous.one,job.seat),previous.receipt)
          assert.equal(row.improved,Boolean(row.confirmed))
        }else{
          row=simulate(M,mask,job,p,dir,key)
          write(dir,p.label,row)
        }
        const cut=row.proof.cut
        if(cuts.has(cut.offset))assert.deepEqual(cut,cuts.get(cut.offset))
        cuts.set(cut.offset,cut)
        rows.push(row)
      }
    }
    const timing=existsSync(join(dir,'summary.json'))?get(dir,'summary').setup:setup
    const summary={key,hash:digest(rows),setup:timing,...summarize(timing,rows)}
    write(dir,'summary',summary)
    console.log(JSON.stringify(summary))
  }finally{mask.close();undo()}
}
if(import.meta.main)run()
