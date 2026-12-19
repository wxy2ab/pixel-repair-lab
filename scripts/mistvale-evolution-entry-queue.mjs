// Global budget for eliminating losses. The queue sees the completed
// shared game and only learns whether a retry won after it has paid for it.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {samples} from './mistvale-evolution-entry-data.mjs'
import {reviewed} from './mistvale-evolution-entry-review.mjs'
import {design,dir} from './mistvale-evolution-entry-retry.mjs'
import {select} from './mistvale-evolution-entry-retry-check.mjs'

const revision=version([import.meta.url,...['entry-review','entry-retry','entry-retry-check',
  'entry-data','rendezvous-learn','rendezvous-zones'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const levels=[32,64,96,110,128,160,192,216]
export function priorities(prior,models){
  if(!prior.first||prior.outcome.win)return []
  const x=design(prior)
  if(!x)return [{arm:1,score:value(models.single,prior.first.input)[0]}]
  return models.pair.map((m,k)=>{
    const [score,conditional]=value(m,x)
    return {arm:k+1,score,conditional}
  }).sort((a,b)=>b.score-a.score)
}
export function learn(groups){
  const single=[],pair=[[],[]]
  for(const {base,games} of groups){
    assert.deepEqual(base.outcome,games[0])
    if(base.outcome.win||!base.first)continue
    const key=base.key,x=design(base)
    if(!x){
      single.push({key,x:base.first.input,y:[+games[1].win]})
      continue
    }
    for(const [k,list] of pair.entries()){
      const win=games[k+1].win,other=games[2-k].win
      // Fit P(win), P(win AND the alternative fails) and P(alternative fails).
      list.push({key,x,y:[+win,+(win&&!other),+!other]})
    }
  }
  const train=(items,seed)=>fit(items,{trees:128,draws:40,depth:6,leaf:14,seed})
  const conditional=tree=>{
    if(tree.length===4)return [tree[0],tree[1],conditional(tree[2]),conditional(tree[3])]
    const [p,only,eligible]=tree
    return [p,eligible?only/eligible:p]
  }
  return {single:train(single,217),pair:pair.map((list,i)=>{
    const f=train(list,318+i)
    return {...f,mean:conditional(f.mean),trees:f.trees.map(conditional)}
  })}
}
// A yielded job costs one full finish. The caller can run it or look up
// its recorded terminal outcome. Only a failure can enqueue the sibling.
export function* schedule(offered,budget){
  assert.ok(Number.isSafeInteger(budget)&&budget>=0)
  const pending=[]
  for(const [j,offers] of offered.entries()){
    if(!offers.length)continue
    assert.ok(offers.length<=2&&new Set(offers.map(t=>t.arm)).size===offers.length)
    for(const t of offers)assert.ok([1,2].includes(t.arm)&&Number.isFinite(t.score))
    pending.push({j,...offers[0],next:offers[1]})
  }
  while(pending.length&&budget--){
    pending.sort((a,b)=>b.score-a.score||a.j-b.j)
    const {j,arm,score,next}=pending.shift()
    const win=yield {j,arm,score}
    assert.equal(typeof win,'boolean')
    if(!win&&next)pending.push({j,arm:next.arm,score:next.conditional??next.score})
  }
}
export function replay(offered,budget,lookup){
  const queue=schedule(offered,budget),log=[]
  let step=queue.next()
  while(!step.done){
    const {j,arm}=step.value
    const win=lookup(j,arm)
    log.push({...step.value,win})
    step=queue.next(win)
  }
  return log
}
function ordered(base){
  return base.map(r=>r.outcome.win||!r.first?[]:r.second?[{arm:1,score:1},{arm:2,score:0}]:[{arm:1,score:1}])
}
function data(index){
  const {rows}=samples(index),{rows:prior}=reviewed('search-'+index)
  return rows.map((r,j)=>{
    const base=prior[j]
    assert.deepEqual([r.key,r.seat,r.input,r.later],[base.key,base.seat,base.first?.input??null,base.second?.round??null])
    return {base,games:r.games[0]}
  })
}
function evaluate(base,games,learner){
  const count=base.filter(r=>r.outcome.win).length
  const model=base.map(r=>priorities(r,learner)),simple=ordered(base)
  for(const [j,r] of base.entries()){
    assert.deepEqual(games[j][0],r.outcome)
    if(!r.first)assert.equal(games[j][1].hash,r.outcome.hash)
    if(!r.second)assert.equal(games[j][2].hash,r.outcome.hash)
  }
  const max=base.length,lookup=(j,k)=>games[j][k].win
  const trial=offers=>replay(offers,max,lookup)
  const logs={ordered:trial(simple),learned:trial(model)}
  const budgets=levels.filter(k=>k<max).concat(max)
  const solved=(log,k)=>count+log.slice(0,k).filter(t=>t.win).length
  // Independent of outcomes, permute map-seat order within the immediate
  // wave, then within the deferred wave. This is an ordering reference,
  // not a confidence interval for performance on other maps.
  let seed=4513
  const shuffled=Array.from({length:500},()=>{
    const jobs=simple.map(q=>q.map(t=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      return {...t,score:t.score+seed/4294967296}
    }))
    const log=trial(jobs)
    return budgets.map(k=>solved(log,k))
  })
  const curve=budgets.map((k,h)=>{
    const order=shuffled.map(v=>v[h]).sort((a,b)=>a-b)
    return {budget:k,ordered:solved(logs.ordered,k),learned:solved(logs.learned,k),
      randomized:order.reduce((a,b)=>a+b,0)/order.length,range90:[order[24],order[474]]}
  })
  const usage=Object.fromEntries(Object.entries(logs).map(([name,log])=>[name,{used:log.length,
    seats:new Set(log.map(t=>t.j)).size,lastGain:log.findLastIndex(t=>t.win)+1}]))
  return {logs,curve,usage,count}
}
export function audit(verify=false){
  const training=[0,1,2].flatMap(data),model=learn(training)
  const {folder,sets}=select(true)
  const dev=read(join(folder,'rows.json'))
  assert.equal(digest(dev),read(join(folder,'summary.json')).hash)
  const fourth=data(3)
  const panels={dev:sets.flatMap(t=>t.rows).map((base,j)=>{
    const {shared,immediate,later}=dev[j].results
    return {base,games:[shared,immediate,later]}
  }),training3:fourth}
  const used=new Set(training.map(t=>t.base.key))
  for(const items of Object.values(panels)){
    const keys=new Set(items.map(t=>t.base.key))
    for(const k of keys){assert.ok(!used.has(k));used.add(k)}
  }
  const plan={revision,training:digest(training),fitted:digest(model),source:digest(panels),levels}
  const key=digest(plan),out=join(dir,'queue',key)
  const summaries={}
  for(const [name,items] of Object.entries(panels)){
    const {logs,...stats}=evaluate(items.map(t=>t.base),items.map(t=>t.games),model)
    summaries[name]={...stats,hash:digest(logs)}
    write(out,name,logs,verify)
  }
  write(out,'plan',plan,verify)
  write(out,'model',model,verify)
  write(out,'summary',{key,...summaries},verify)
  console.log(JSON.stringify({key,...summaries}))
}
if(import.meta.main)audit(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
