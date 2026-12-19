// Benchmark only on already sealed training branches. Do not open a
// development manifest or write anywhere inside a source experiment.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version,root} from './mistvale-evolution-jobs.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as grid,actor} from './mistvale-evolution-inlet-grid.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {revised} from './mistvale-evolution-inlet-polish-play.mjs'
import {improves} from './mistvale-evolution-inlet-revisit-rank.mjs'
import {turnCache} from './mistvale-evolution-inlet-polish-cache.mjs'

const source='d6b69ef6a1f8d20af811fb266b263464d81623a2656a0c604edb4de5c0937f66'
const home=join(root,'training/mistvale/evolution'),origin=join(home,'inlet/polish',source)
const revision=version([...sources('mistvale-evolution-inlet-polish-cache-bench.mjs')])
function selection(){
  const p=get(origin,'plan'),sourceKey=digest(p)
  assert.deepEqual([p.revision,p.split],[source,'search'])
  const ids=[3,6,7],tasks=[],engine=environment()
  let chain=sourceKey
  for(let n=1;n<=8;n++){
    const visit=get(origin,'visit-'+n)
    assert.deepEqual([visit.id,visit.epoch,visit.chain],[n-1,1,chain])
    chain=digest(visit)
    if(!ids.includes(visit.id))continue
    const folder=join(origin,'g'+visit.id),job=p.jobs[visit.id]
    const stamp=p.inputs.find(t=>t.index===job.index)
    const dir=join(grid,String(job.index),stamp.grid),plan=get(dir,'plan'),rows=get(dir,'rows')
    assert.deepEqual([digest(plan),digest(rows),plan.config.split,plan.config.engine,plan.config.opponent],
      [stamp.grid,stamp.hash,'search',engine,opponent])
    assert.deepEqual(rows[job.j].results[job.arm],job.y)
    const attempts=visit.labels.map(label=>get(folder,label))
    assert.equal(digest(attempts),visit.hash)
    tasks.push({visit:n,id:visit.id,seal:chain,job,stamp,labels:visit.labels,hash:visit.hash})
  }
  assert.deepEqual(tasks.map(t=>t.job.arm),['caravan','guild','line'])
  const plan={source,sourceKey,revision,tasks,engine,opponent,split:'search',observer:'protectedView',
    rule:'Three fixed sealed visits. Complete all siblings under each recorded incumbent, including rejected trials.'}
  const key=digest(plan),dir=join(home,'inlet-polish-cache',key)
  return {key,dir,plan}
}

function clock(fn){
  const begin=performance.now(),cpu=process.cpuUsage()
  const value=fn(),wall=performance.now()-begin,spent=process.cpuUsage(cpu)
  return {value,time:{wallMs:Math.round(wall*1000)/1000,cpuMs:(spent.user+spent.system)/1000}}
}
function trial(M,mask,key,{job,id,stamp,labels}){
  const {index,i,j,seat,group,arm,link}=job
  const dir=join(grid,String(index),stamp.grid),plan=get(dir,'plan')
  const item=artifact({plan,dir,grid:stamp.grid},j,arm),map=plan.maps.find(t=>t.i===i)
  assert.deepEqual([item.link,terminal(item.one.data,seat)],[link,job.y])
  const folder=join(origin,'g'+id),build=actor(group,arm,plan.config)
  const report={id,i,seat,index,group,arm,fog:!!map.config.fog,link,initial:item.one.data.trace.length,attempts:[]}
  const timing={id,attempts:[]}
  let cache
  try{
    const initial=clock(()=>{
      cache=turnCache(M,mask,map,seat,group,arm)
      return cache.prime(item.one)
    })
    let incumbent=initial.value,current=link
    timing.initial=initial.time
    report.checkpoints=incumbent.checkpoints
    for(const [k,label] of labels.entries()){
      const row=get(folder,label),ref=verified(folder,key,map,seat,label)
      assert.deepEqual([row.from,row.link,row.before,row.accepted],
        [current,ref.link,terminal(incumbent.one.data,seat),improves(row.before,row.after)])
      const offset=row.point.offset
      if(!k){
        const unchanged=cache.resume(incumbent,row.point.round)
        assert.deepEqual(unchanged.one,incumbent.one)
        assert.equal(unchanged.offset,offset)
      }
      // Alternate order of measurement. Never share model memory or a
      // running simulator with the from-opening reference implementation.
      const cached=()=>clock(()=>cache.branch(incumbent,row))
      const full=()=>clock(()=>game(M,mask,map,seat,revised(build,row.edits)))
      const [a,b]=k%2?[full(),cached()]:[cached(),full()]
      const [branch,fresh]=k%2?[b,a]:[a,b]
      const {one,decisions,edits}=branch.value
      assert.deepEqual(edits,row.edits)
      assert.deepEqual(one,fresh.value)
      assert.deepEqual(one.data.trace,ref.one.data.trace)
      assert.equal(digest(one),digest(ref.one))
      assert.deepEqual(one.data.trace.slice(0,offset),incumbent.one.data.trace.slice(0,offset))
      assert.deepEqual(one.data.trace[offset],[seat,row.point.round,row.action])
      assert.deepEqual(terminal(one.data,seat),row.after)
      const replay=clock(()=>check(M,map,one,seat))
      assert.deepEqual(replay.value,ref.receipt)
      assert.deepEqual([replay.value.n,replay.value.repairs,one.data.repairs],
        [one.data.trace.length,0,[]])
      const hit={label,from:row.from,link:row.link,round:row.point.round,method:row.method,
        edits,accepted:row.accepted,offset,decisions,hash:one.data.hash,record:digest(one),receipt:replay.value,
        outcome:row.after}
      report.attempts.push(hit)
      timing.attempts.push({label,full:fresh.time,cached:branch.time,replay:replay.time})
      if(row.accepted){incumbent=branch.value;current=row.link}
      console.log(JSON.stringify({id,i,seat,label,offset,decisions,accepted:row.accepted,
        full:fresh.time.wallMs,cached:branch.time.wallMs,replay:replay.time.wallMs}))
    }
    return {report,timing}
  }finally{cache?.close()}
}

const sum=(rows,f)=>rows.reduce((n,r)=>n+f(r),0)
export function totals(rows){
  const trials=rows.flatMap(t=>t.attempts)
  const full=sum(trials,t=>t.outcome.actions),suffix=sum(trials,t=>t.decisions)
  const initial=sum(rows,t=>t.initial),accepted=sum(trials,t=>t.accepted?t.outcome.actions:0)
  const saved=sum(trials,t=>t.offset)
  assert.equal(full-suffix,saved)
  return {trials:trials.length,accepted:trials.filter(t=>t.accepted).length,full,suffix,initial,saved,
    netSaved:saved-initial,redecideAccepted:accepted,replayed:full,repairs:sum(trials,t=>t.receipt.repairs)}
}
export function compare(rows,timing,field){
  const byLabel=(t,i)=>t.attempts.map((a,j)=>({...a,accepted:rows[i].attempts[j].accepted}))
  const attempts=timing.flatMap(byLabel),initial=sum(timing,t=>t.initial[field])
  const baseline=sum(attempts,t=>t.full[field]),suffix=sum(attempts,t=>t.cached[field])
  const check=sum(attempts,t=>t.replay[field])
  const accepted=sum(attempts,t=>t.accepted?t.full[field]+t.replay[field]:0)
  const ratio=(x,y)=>Math.round(1000*x/y)/1000
  const round=x=>Math.round(x*1000)/1000
  return {baseline:round(baseline),suffix:round(suffix),initial:round(initial),nativeCheck:round(check),
    additionalAccepted:round(accepted),warm:ratio(baseline,suffix),includingInitial:ratio(baseline,suffix+initial),
    withChecks:ratio(baseline+check+accepted,suffix+initial+check+accepted)}
}
if(import.meta.main){
  const {plan,key,dir}=selection(),verify=process.argv.includes('--verify')||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,verify)
  console.log(JSON.stringify({key,verify}))
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const rows=[],timing=[]
  try{
    for(const t of plan.tasks){
      const result=trial(M,mask,plan.sourceKey,t)
      rows.push(result.report)
      timing.push(result.timing)
      write(dir,'visit-'+t.visit,result.report,verify)
    }
    const summary={key,hash:digest(rows),...totals(rows)}
    const times={key,timing,wall:compare(rows,timing,'wallMs'),cpu:compare(rows,timing,'cpuMs')}
    write(dir,'rows',rows,verify)
    if(!verify&&!existsSync(join(dir,'timing.json')))write(dir,'timing',times)
    const original=get(dir,'timing')
    assert.equal(original.key,key)
    const seal={...summary,timingHash:digest(original)}
    write(dir,'summary',seal,verify)
    console.log(JSON.stringify({seal,wall:times.wall,cpu:times.cpu}))
  }finally{mask.close();undo()}
}
