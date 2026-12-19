// Exploratory continuation rule suggested by folds 44..51 only.
// Charge the common first attempt. Choose a two-attempt continuation from
// previous paid paths, then rerank from scratch on the actual three receipts.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {improved} from './mistvale-evolution-harbor-rerank.mjs'
import {key,dir,saved} from './mistvale-evolution-delta-rank-search.mjs'
import {next,measure,family} from './mistvale-evolution-delta-rank-policy.mjs'
import {benchmark,grouped,compare} from './mistvale-evolution-delta-rank-stats.mjs'
const revision=version([import.meta.url,'mistvale-evolution-delta-rank-stats.mjs',
  'mistvale-evolution-delta-rank-policy.mjs','mistvale-evolution-delta-rank-search.mjs'])
const rules=['rank18','switch18','hold18']
export function observation(index,players,base,first){
  return {index,players,prior:base.win,won:first.win,better:improved(base,first),
    family:family[first.arm],signal:first.signal}
}
function firstPaid(t){
  const arm=t.paths.rank18.path[0].arm
  for(const m of rules)assert.equal(t.paths[m].path[0].arm,arm)
  return observation(t.index,t.players,t.record.byArm.base,t.record.byArm[arm])
}
export function learn(t){
  const x=firstPaid(t)
  const payoff=Object.fromEntries(rules.map(m=>{
    const a=t.paths[m].stats[3].attempts.slice(1)
    const steps=a.filter(v=>v.better).length
    return [m,Number(steps>0)+.2*Number(steps>1)-.05*a.filter(v=>v.duplicate).length]
  }))
  return {...x,payoff}
}
export function route(previous,x){
  const gains=Object.fromEntries(rules.map(a=>[a,0]))
  let mass=0,squares=0
  for(const t of previous){
    assert.ok(t.index<x.index,'Same or future batch')
    const w=(x.signal===t.signal?1:.15)*(x.prior===t.prior?1:.35)*(x.won===t.won?1:.3)*
      (x.players===t.players?1:.65)*(x.better===t.better?1:.8)*(x.family===t.family?1:.7)
    for(const a of rules)gains[a]+=w*t.payoff[a]
    mass+=w
    squares+=w*w
  }
  const menu=rules.map(rule=>({rule,value:(gains[rule]+.40+Number(rule==='rank18')*.15)/(mass+2)}))
  menu.sort((a,b)=>b.value-a.value)
  return {rule:menu[0].rule,menu,mass,effective:squares?mass*mass/squares:0}
}
export function extend(history,previous,t){
  const x=firstPaid(t)
  const decision=route(previous,x)
  const path=t.paths[decision.rule].path.slice(0,3)
  const {byArm,one,four,players,index}=t.record
  const s={index,one,four,players,done:[byArm.base,...path.map(e=>byArm[e.arm])]}
  for(let j=3;j<6;j++){
    const q=next(history,s,'rank18')
    path.push(q)
    s.done.push(byArm[q.arm])
  }
  const stats={3:measure(byArm,path.slice(0,3)),6:measure(byArm,path)}
  assert.deepEqual(stats[3],t.paths[decision.rule].stats[3])
  if(decision.rule==='rank18')assert.deepEqual(path,t.paths.rank18.path)
  return {index,i:t.i,seat:t.seat,x,decision,path,stats}
}
export function run(verify=false){
  const seal=get(dir,'verified')
  assert.equal(seal.key,key)
  const plan={revision,source:key,seal:digest(seal),rules,burn:[44,51],first:52,last:63,exploratory:true,
    rule:'Same first as rank18. Choose two follow-up executions from prior batches, then use rank18 on actual paid outcomes.'}
  const receipt=digest(plan),folder=join(dir,'route-'+receipt)
  write(folder,'plan',plan,verify)
  const history=[],previous=[],folds=[],paths=[],rows=[]
  for(let index=43;index<=63;index++){
    const fold=saved(index)
    assert.equal(digest(fold),seal.folds[index-43].hash)
    assert.equal(digest(history),fold.training.hash)
    if(index>=52){
      const current=fold.rows.map(t=>extend(history,previous,t))
      folds.push({index,prior:previous.length,source:digest(previous),hash:digest(current)})
      paths.push(...current)
      for(const [j,t] of fold.rows.entries()){
        // Relabel slots locally for paired statistics only. Returned fields
        // are always named by their true method, and old files stay intact.
        rows.push({...t,paths:{...t.paths,rank12:t.paths.rank18,rank18:current[j]}})
      }
    }
    if(index>43)previous.push(...fold.rows.map(learn))
    history.push(...fold.rows.map(t=>t.record))
  }
  assert.equal(rows.length,216)
  const summarize=g=>{
    const b=benchmark(g)
    return {base:b.base,router:b.per.rank18,rank18:b.per.rank12,adaptive:b.per.adaptive}
  }
  const paired=compare(rows)
  const summary={receipt,hash:digest(paths),folds,...summarize(rows),
    byRule:grouped(rows,t=>t.paths.rank18.decision.rule,summarize),
    byFirst:grouped(rows,t=>t.paths.rank18.x.signal,summarize),
    byBatch:grouped(rows,t=>t.index,summarize),
    paired:{draws:paired.draws,vsRank18:paired.pairs['rank18-rank12'],vsAdaptive:paired.pairs['rank18-adaptive']}}
  write(folder,'rows',paths,verify)
  write(folder,'summary',summary,verify)
  write(folder,'verified',{receipt,hash:digest(summary)},verify)
  console.log(JSON.stringify({receipt,uses:Object.fromEntries(Object.entries(summary.byRule).map(([k,t])=>[k,t.base.n])),
    improved:[3,6].map(n=>summary.router[n].improved),rescued:[3,6].map(n=>summary.router[n].rescued)}))
  return summary
}
if(import.meta.main)run(process.argv.includes('--verify'))
