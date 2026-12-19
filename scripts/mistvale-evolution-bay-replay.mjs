// Retrospective comparison on fully observed search panels. Replicates
// vary the experimenter's exploration only. Their maps are identical.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {home} from './mistvale-evolution-bay-complete.mjs'
import {book} from './mistvale-evolution-bay-train.mjs'
import {families} from './mistvale-evolution-harbor-family.mjs'
import {catalog} from './mistvale-evolution-bay-policy.mjs'
import {improved} from './mistvale-evolution-harbor-rerank.mjs'
import {initial,assign,update,extend} from './mistvale-evolution-bay-feedback.mjs'
const revision=version([import.meta.url,...['bay-train','bay-policy','bay-feedback','bay-fit',
  'harbor-family','harbor-rerank'].map(f=>'mistvale-evolution-'+f+'.mjs')])
const groups=Object.keys(families)
const sum=(xs,fn)=>xs.reduce((a,t)=>a+Number(fn(t)),0)
const distinct=(t,arms)=>new Set(arms.map(a=>t.results[a].hash)).size
const won=(t,a)=>t.results[a].win
const better=(t,a)=>improved(t.results.base,t.results[a])
export function profile(rows,arms){
  const losses=rows.filter(t=>!won(t,'base')),wins=rows.filter(t=>won(t,'base'))
  const run=aa=>sum(losses,t=>aa.some(a=>won(t,a)))
  const union=run(arms)
  const entries=arms.map(a=>({a,wins:sum(rows,t=>won(t,a)),rescued:run([a]),
    lost:sum(wins,t=>!won(t,a)),only:sum(losses,t=>won(t,a)&&arms.every(b=>a===b||!won(t,b))),
    timeout:sum(rows,t=>t.results[a].timeout)}))
  return {n:rows.length,wins:wins.length,losses:losses.length,entries,union,
    extra:union-entries[0].rescued,extraOverBest:union-Math.max(...entries.map(t=>t.rescued)),
    allDistinct:sum(rows,t=>distinct(t,arms)===arms.length),
    mixed:sum(rows,t=>new Set(arms.map(a=>won(t,a))).size>1),
    improved:sum(rows,t=>arms.some(a=>better(t,a)))}
}
function panel(rows){
  const base=Object.fromEntries(Object.entries({...families,all:catalog}).map(([f,a])=>[f,profile(rows,a)]))
  const original=groups.map(g=>families[g][0])
  return {...base,original:profile(rows,original)}
}
function distribution(numbers){
  const a=[...numbers].sort((x,y)=>x-y)
  return {low:a[0],mean:sum(a,x=>x)/a.length,high:a.at(-1)}
}
function random(seed,i,seat){
  return parseInt(digest(['bay-replay',seed,i,seat]).slice(0,12),16)/2**48
}
export function blind(t){
  const {index,i,players,seat,one}=t
  return {index,i,players,seat,one,results:{base:t.results.base}}
}
function sample(t,state,trained,first,seed){
  const u=random(seed,t.i,t.seat),decision=assign(state,trained,first,t,u)
  const ranked=decision.plan.estimates
  const uniform=families[groups[Math.floor(groups.length*u)]]
  const sampled=families[decision.plan.selected]
  const best=families[ranked[0].family]
  // Equal costs in branch count. The cross-family control tries the
  // original implementation of each of the top three strategies.
  const cross=ranked.slice(0,3).map(p=>families[p.family][0])
  return {decision,options:{sampled,uniform,best,cross}}
}
export function simulate(rows,start,seed){
  let state=start
  const first=update(state,52).policy,log=[]
  for(let index=52;index<=63;index++){
    const batch=rows.filter(t=>t.index===index)
    const trained=update(state,index)
    const plans=batch.map(t=>sample(blind(t),state,trained,first,seed))
    const observed=batch.map((t,j)=>{
      const {decision,options}=plans[j]
      const record={index,i:t.i,seat:t.seat,decision,tests:{}}
      for(const [name,arms] of Object.entries(options)){
        assert.equal(new Set(arms).size,3)
        const improved=arms.some(a=>better(t,a))
        record.tests[name]={arms,improved,rescued:!won(t,'base')&&improved,
          distinct:distinct(t,arms),actions:sum(arms,a=>t.results[a].actions)}
      }
      log.push(record)
      const results={base:t.results.base}
      for(const arm of decision.arms)results[arm]=t.results[arm]
      return {...blind(t),results,decision}
    })
    state=extend(state,observed,index)
  }
  const tests=Object.fromEntries(Object.keys(log[0].tests).map(n=>[n,
    Object.fromEntries(['improved','rescued','actions','distinct'].map(k=>[k,sum(log,t=>t.tests[n][k])]))]))
  const live=Object.fromEntries(['original','static','live','changed','timeouts'].map(k=>[k,sum(state.rounds,t=>t[k])]))
  return {seed,log,tests,live,rounds:state.rounds}
}
export function run(verify=false){
  const {key:source,rows}=book(63)
  const plan={revision,source,from:52,to:63,draws:24,split:'search',budget:3,
    note:'Same 72 maps and 216 physical seats across all draws. Conditional on the observed path of the sampler.'}
  const key=digest(plan),dir=join(home,'replay',key)
  write(dir,'plan',plan,verify)
  const full=panel(rows)
  const batch=Object.fromEntries([...Map.groupBy(rows,t=>43+3*Math.floor((t.index-43)/3))].map(([i,r])=>[i,panel(r)]))
  const players=Object.fromEntries([...Map.groupBy(rows,t=>t.players)].map(([i,r])=>[i,panel(r)]))
  const csv=[['batch','map','seat','players','strategy','base_win','distinct','execution','win','timeout','rounds','losses','trace']]
  for(const t of rows)for(const [strategy,arms] of Object.entries(families)){
    for(const arm of arms){
      const v=t.results[arm]
      csv.push([t.index,t.i,t.seat,t.players,strategy,+won(t,'base'),distinct(t,arms),arm,+v.win,+v.timeout,v.rounds,v.losses,v.hash])
    }
  }
  const hash=table(dir,'all-runs',csv,verify)
  const start=initial(rows.filter(t=>t.index<52)),repeats=[]
  for(let seed=0;seed<plan.draws;seed++){
    const {log,...entry}=simulate(rows,start,seed)
    write(dir,'seed-'+seed,log,verify)
    repeats.push({...entry,hash:digest(log)})
  }
  const summarize=f=>Object.fromEntries(Object.keys(f(repeats[0])).map(k=>[k,distribution(repeats.map(t=>f(t)[k]))]))
  const tests=Object.fromEntries(Object.keys(repeats[0].tests).map(n=>[n,summarize(t=>t.tests[n])]))
  const live=summarize(t=>t.live)
  const summary={key,hash,full,batch,players,tests,live,repeats:digest(repeats)}
  write(dir,'repeats',repeats,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({key,tests,live}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
