import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {root as grid,source,alive} from './mistvale-evolution-inlet-grid.mjs'
import {root as trainer} from './mistvale-evolution-inlet-grid-evolve.mjs'
import {root as films} from './mistvale-evolution-inlet-film.mjs'
import {remaining} from './mistvale-evolution-inlet-grid-fit.mjs'
import {windowFor} from './mistvale-evolution-inlet-grid-view.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'
import {fit,experts,attempt,materialize,opening,mixture} from './mistvale-evolution-inlet-rescue-model.mjs'

export function load(index){
  const name='batch-'+index,seal=get(trainer,name),film=get(films,name)
  const dir=join(trainer,String(index),seal.key),spec=get(dir,'plan'),sum=get(dir,'summary')
  const picks=get(dir,'rows'),positions=get(dir,'positions'),stamp=get(grid,name)
  const raw=get(join(grid,String(index),stamp.grid),'rows')
  const prior=get(source,name),old=get(join(source,String(index),prior.key),'rows')
  const origin=get(join(grid,String(index),stamp.grid),'plan')
  const entry=get(join(source,String(index),prior.key),'summary')
  assert.deepEqual([digest(origin),origin.stamp,digest(entry),entry.control.hash],
    [stamp.grid,prior,prior.previous,digest(old)])
  assert.deepEqual([spec.split,spec.index,digest(spec),digest(sum),digest(picks),digest(positions)],
    ['search',index,seal.key,seal.chain,sum.hash,sum.positions])
  assert.deepEqual([spec.stamp,digest(raw),film.index,film.stamp,digest(film.rows),raw.length],
    [stamp,stamp.hash,index,stamp,film.hash,108])
  const rows=raw.map((t,j)=>{
    const {group,i,seat,results}=t,p=picks[j],o=old[j],L=film.rows[j]
    const active=p.prior,gate=o.gate
    for(const r of [p,o,L,positions[j]])assert.deepEqual([r.i,r.seat],[i,seat])
    assert.deepEqual([o.active,results[active],L.group,p.group,results.base],
      [active,p.results.player,group,group,p.results.base])
    if(gate!==null)assert.equal(typeof gate,'boolean')
    const x=positions[j].windows[windowFor(group)[0]]?.x
    const features=opening(x)
    if(features)assert.ok(features.every(Number.isFinite))
    const arms=remaining(group,active,gate)
    const outcomes=Object.fromEntries(Object.entries(results).map(([a,y])=>[a,materialize(y,L.arms[a])]))
    return {i,seat,index,group,gate,active,opening:features,arms,outcomes,original:p.original,trained:p.ranked}
  })
  return {rows,source:{seal,stamp,film:film.hash}}
}
export const names=['original','trained',...experts,'mix']
const n=(xs,f)=>xs.filter(f).length
export function evaluate(t,model,weights){
  const {i,seat,index,group,active,opening,gate,arms,outcomes:y}=t
  const q={index,group,active,opening,gate,arms}
  const base=y[active],won=base.win
  // Route construction is sealed before scoring. A route can only pay
  // for the known starting game and its first experimental result.
  const pick=w=>{
    const paid=[]
    const line=attempt(model,q,a=>{
      assert.ok(paid.length===0?a===active:paid.length===1&&a!==active&&arms.includes(a))
      paid.push(a)
      return y[a]
    },w)
    assert.deepEqual(paid,[active,line[0]])
    assert.ok(line[0]!==line[1]&&arms.includes(line[1]))
    return line
  }
  const routes={original:t.original,trained:t.trained}
  for(const [j,name] of experts.entries())routes[name]=pick(experts.map((_,k)=>Number(k===j)))
  routes.mix=pick(weights)
  const evals={}
  const kept=[...new Set(['base',active,...(y.prior?['prior']:[])])]
  const free=kept.some(a=>y[a].win)
  const hit=a=>improves(base,y[a])
  for(const [key,route] of Object.entries(routes)){
    assert.equal(route.length,2)
    const paid=route.map(a=>y[a])
    const win=paid.some(r=>r.win)
    evals[key]={first:hit(route[0]),hit:route.some(hit),rescue:!won&&win,better:won&&route.some(hit),
      repeat:new Set([base,...paid].map(v=>v.hash)).size<3,archive:free||win}
  }
  const possible=arms.filter(hit)
  return {i,seat,index,group,active,won,free,routes,evals,possible,
    reachable:possible.length>0,any:free||possible.length>0}
}
export function compare(rows){
  const stats={}
  for(const key of names){
    const value=t=>t.evals[key]
    stats[key]=Object.fromEntries(['hit','first','rescue','better','repeat','archive'].map(k=>[k,n(rows,t=>value(t)[k])]))
    stats[key].sole=n(rows,t=>!t.won&&t.possible.length===1&&value(t).rescue)
    stats[key].gained=n(rows,t=>value(t).rescue&&!t.evals.trained.rescue)
    stats[key].missed=n(rows,t=>!value(t).rescue&&t.evals.trained.rescue)
  }
  return {seats:rows.length,won:n(rows,t=>t.won),kept:n(rows,t=>t.free),
    canRescue:n(rows,t=>!t.won&&t.reachable),possible:n(rows,t=>t.any),stats}
}
const revision=version([...sources('mistvale-evolution-inlet-rescue.mjs')])
export const root=join(home,'rescue',revision)
export async function replay(through,mode){
  assert.ok(Number.isInteger(through)&&through>=184&&through<=210)
  assert.ok(['run','follow','verify'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root)
  try{
    console.log(JSON.stringify({revision,mode,through}))
    const history=[],decisions=[]
    let chain=revision
    for(let index=184;index<=through;index++){
      const name='batch-'+index
      for(const parent of [trainer,films]){
        const ready=()=>existsSync(join(parent,name+'.json'))
        while(mode==='follow'&&!ready()&&alive(parent))await wait(20000)
        if(!ready()&&mode==='follow')return
      }
      const model=fit(history,index)
      const heads={}
      const {rows,source}=load(index)
      for(const g of new Set(rows.map(t=>t.group)))
        heads[g]=[false,true].map(won=>mixture(decisions,index,g,won))
      const tests=rows.map(t=>evaluate(t,model,heads[t.group][Number(t.outcomes[t.active].win)].weights))
      const descriptor={revision,chain,index,split:'search',source,heads,records:digest(model)}
      const report={descriptor,tests,summary:compare(tests)}
      decisions.push(...tests)
      history.push(...rows)
      const cumulative=compare(decisions)
      const forward=compare(decisions.filter(t=>t.index>=191))
      write(root,name,{...report,cumulative,forward},verify)
      chain=digest(report)
      console.log(JSON.stringify({index,chain,totals:Object.fromEntries(names.map(a=>{
        const t=cumulative.stats[a]
        return [a,[t.rescue,t.better,t.sole,t.archive]]
      }))}))
    }
  }finally{done()}
}
if(import.meta.main)await replay(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
