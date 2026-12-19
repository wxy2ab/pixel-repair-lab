// Paired ablation. All three neural models share labels, network width,
// seeds, training time in epochs and the same eligibility for decisions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read,root as boards} from './mistvale-evolution-inlet-shoal-board.mjs'
import {root as archive,panel} from './mistvale-evolution-inlet-shoal-fit.mjs'
import {parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {pick,purse} from './mistvale-evolution-inlet-shoal-player.mjs'
import {playback,totals} from './mistvale-evolution-inlet-shoal-learn.mjs'
import {family,orders,search} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {fit,kinds} from './mistvale-evolution-inlet-shoal-mlp.mjs'
import {predict,decide} from './mistvale-evolution-inlet-shoal-value.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
const revision=version([...sources('mistvale-evolution-inlet-shoal-study.mjs')])
export const root=join(home,'shoal-study',revision)
const eq=assert.deepEqual
export function merge(rows,xs){
  eq(rows.map(t=>[t.i,t.seat]),xs.map(t=>[t.i,t.seat]))
  return rows.map((t,j)=>({...t,x:xs[j].x}))
}
export function load(first,last){
  const fields=[]
  for(let j=first;j<=last;j++)fields.push(...read(j))
  return merge(panel(first,last),fields)
}
export const common={margin:.015,cost:.5,risk:0}
function tune(model,cal){
  const pred=cal.map(t=>predict(model,t.c,t.x)),stats=[]
  for(const margin of [0,.015,.05,.1])for(const cost of [.5,1.5])for(const risk of [0,.25]){
    const rule={margin,cost,risk}
    let wins=0,loss=0,late=0
    for(const [j,t] of cal.entries()){
      const y=t.results[decide(pred[j],rule)]
      wins+=+y.win;loss+=+(t.results.base.win&&!y.win);late+=+y.timeout
    }
    stats.push({rule,wins,loss,late,score:wins-.5*late-.1*loss})
  }
  return stats.sort((a,b)=>b.score-a.score)
}
export function study(train,cal,schema){
  const models={},audit={}
  for(const k of kinds){
    const model=fit(train,schema,k),tuning=tune(model,cal)
    models[k]={model,rule:tuning[0].rule}
    audit[k]={hash:digest(model),size:model.norm.mean.length,tuning}
    console.log(JSON.stringify({k,size:audit[k].size,cal:tuning[0]}))
  }
  return {models,audit}
}
export function controls(){
  const prior=parameters(),old=get(archive,'model'),p=get(archive,'ticket')
  eq(digest(old),p.model)
  return {prior,old,rule:p.chosen.search}
}
export function score(models,{prior,old,rule},t){
  const {c,x,i,seat,results,group,paths,terrain}=t,b=results.base
  const routes={base:'base',purse:purse(prior,c),frozen:pick(prior,c)}
  const order=orders(old.groups[family(c)],c,b)
  const run=q=>search(old,c,b,paths.base,rule,playback(t),q)
  const calls={single:run(order)}
  for(const k of kinds){
    const p=predict(models[k].model,c,x)
    routes[k]=decide(p,common)
    routes[k+'Tuned']=decide(p,models[k].rule)
    const bonus=new Map(p.map(t=>[t.arm,t.hit]))
    const rank=t=>(t.p+.5*(bonus.get(t.k)??0))/(.25+t.cost)**.45
    calls[k]=run(order.slice().sort((a,b)=>rank(b)-rank(a)))
  }
  return {i,seat,c,group,terrain,results,routes,calls}
}
export function report(rows){
  const paired=rs=>({
    map:compare(rs,'map','rules').all,matrix:compare(rs,'matrix','map').all,
    whole:compare(rs,'matrix','rules').all
  })
  const calls=rows.map(({i,seat,calls})=>{
    const routes={},results={}
    for(const [k,v] of Object.entries(calls)){
      routes[k]=k;results[k]={win:!!v.hit,timeout:false}
    }
    return {i,seat,routes,results}
  })
  return {all:totals(rows),limited:totals(rows.filter(t=>t.c.slots)),open:totals(rows.filter(t=>!t.c.slots)),
    paired:paired(rows),search:paired(calls),vsBase:compare(rows,'matrix','base'),vsFrozen:compare(rows,'matrix','frozen')}
}
export function models(){
  const stored=get(root,'models'),s=get(root,'summary'),plan=get(root,'plan')
  eq([revision,digest(stored),digest(plan)],[plan.revision,s.models,s.plan])
  return stored
}
export function run(verify){
  const train=load(184,200),cal=load(201,204),schema=get(boards,'features'),info=get(boards,'summary')
  const context=controls(),plan={revision,split:'search',train:digest(train),cal:digest(cal),controls:digest(context),
    archive:digest(info),common,compare:'fixed cost, map vs rules and matrix vs map, then secondary calibrated routes and offline ordering'}
  eq([info.features,info.seats],[digest(schema),2916])
  save(root,'plan',plan,verify)
  const {models:nets,audit}=study(train,cal,schema)
  save(root,'audit',audit,verify);save(root,'models',nets,verify)
  const test=load(205,210),seen=new Set([...train,...cal].map(t=>t.terrain))
  assert.ok(test.every(t=>!seen.has(t.terrain)))
  const rows=test.map(t=>score(nets,context,t)),stats=report(rows)
  const summary={plan:digest(plan),models:digest(nets),audit:digest(audit),test:digest(rows),stats}
  save(root,'test',rows,verify);save(root,'summary',summary,verify)
  eq(digest(models()),digest(nets))
  console.log(root,JSON.stringify({wins:stats.all.live,hits:stats.all.search,paired:stats.paired}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
