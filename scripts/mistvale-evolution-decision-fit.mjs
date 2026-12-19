// Two separate learners from the same paired trials. The live policy
// learns change vs. keeping the move, including original victories. The
// search model ranks the alternatives within each completed defeat.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {arms} from './mistvale-evolution-horizon-games.mjs'
import {dir as prior,loadFrozen} from './mistvale-evolution-horizon-fit.mjs'
import {dir as data,load} from './mistvale-evolution-decision-data.mjs'
import {vector,choose,score} from './mistvale-evolution-decision-policy.mjs'
import {names,predict} from './mistvale-evolution-race-learn.mjs'
import {archive,allocate,summary as tally} from './mistvale-evolution-race-search.mjs'
import {frozen as checkpoint} from './mistvale-evolution-race-fit.mjs'

const revision=version([import.meta.url,...['decision-policy','decision-data','race-fit',
  'race-learn','race-search','horizon-policy'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(data,'fit',revision)
const variants={steady:[45,.035],direct:[10,.01],wide:[120,0],guarded:[45,.09],responsive:[5,.05]}
const quality=r=>Number(r.win)-.10*Number(r.timeout)
function regression(items,d,penalty){
  // Center each column rather than making the intercept compete with
  // constant inputs. Shrink the intercept toward keeping the move.
  const mass=items.reduce((s,t)=>s+t.w,0),w=new Float64Array(d)
  if(!mass)return [...w]
  const mean=new Float64Array(d)
  let center=0
  for(const {x,y,w:weight} of items){
    center+=weight*y
    for(let j=1;j<d;j++)mean[j]+=weight*x[j]
  }
  center/=mass
  for(let j=1;j<d;j++)mean[j]/=mass
  const residual=Float64Array.from(items,t=>t.y-center)
  for(let pass=0;pass<12;pass++){
    for(let j=1;j<d;j++){
      let g=-w[j]*penalty,h=penalty
      for(let i=0;i<items.length;i++){
        const t=items[i],v=t.x[j]-mean[j]
        g+=t.w*v*residual[i]
        h+=t.w*v*v
      }
      const delta=g/h
      if(Math.abs(delta)<1e-9)continue
      w[j]+=delta
      for(let i=0;i<items.length;i++)residual[i]-=delta*(items[i].x[j]-mean[j])
    }
  }
  w[0]=center*mass/(mass+12)-w.reduce((s,c,j)=>s+c*mean[j],0)
  return [...w].map(v=>Number(v.toFixed(9)))
}
function examples(rows,fields){
  return rows.map(({q,trials,states})=>{
    const options=Object.entries(q.options)
    const mean=options.reduce((s,[a])=>s+Number(trials[a].result.win),0)/Math.max(1,options.length)
    const offers=options.map(([arm,o])=>({
      arm,x:vector(fields,states[o.offset],o.features),w:3/q.players,
      live:quality(trials[arm].result)-quality(q.original),
      rank:Number(trials[arm].result.win)-mean
    }))
    return {offers,loss:!q.original.win}
  })
}
function fit(history,fields){
  const width=history.flatMap(t=>t.offers)[0].x.length
  const train=(keys,k,target)=>{
    const all=history.filter(t=>target==='live'||t.loss).flatMap(t=>t.offers)
    return Object.fromEntries(keys.map(a=>[a,regression(all.filter(t=>t.arm===a)
      .map(t=>({x:t.x,w:t.w,y:t[target]})),width,k)]))
  }
  const gates=Object.fromEntries(Object.entries(variants).map(([name,[k,threshold]])=>
    [name,{version:5,arms,threshold,fields,weights:train(arms,k,'live')}]))
  const rank={fields,weights:train(names,18,'rank')}
  return {gates,rank}
}
// Offline simulation exposes offers in action order. It cannot return to
// an earlier trade or choose between offers made at different times.
export function decide(gate,{q,states}){
  const turns=new Map()
  for(const k of gate.arms){
    const o=q.options[k]
    if(!o)continue
    if(!turns.has(o.offset))turns.set(o.offset,{})
    turns.get(o.offset)[k]=o
  }
  for(const offset of [...turns.keys()].sort((a,b)=>a-b)){
    const result=choose(gate,states[offset],turns.get(offset))
    if(result)return {...result,offset}
  }
  return {arm:'keep'}
}
export function reorder(rank,model,row,order){
  const {q,states}=row
  return order.map(v=>{
    const {arm}=v,o=q.options[arm]
    const advantage=score(rank,arm,states[o.offset],o.features)
    const {p,cost}=predict(model,q,arm)
    const priority=(.6*p+.4*v.marginal+.65*advantage)/Math.sqrt(cost/q.original.actions)
    return {...v,priority,advantage}
  }).sort((a,b)=>b.priority-a.priority)
}
function stats(trials){
  const all=Object.keys(trials[0].outcomes)
  const live=Object.fromEntries(all.map(k=>{
    let value=0,wins=0,gained=0,lost=0,timeouts=0
    const counts={}
    for(const {outcomes,players} of trials){
      const t=outcomes[k],base=outcomes.base
      counts[t.arm]=(counts[t.arm]??0)+1
      wins+=t.win
      gained+=t.win&&!base.win
      lost+=!t.win&&base.win
      timeouts+=t.timeout
      value+=(quality(t)-quality(base))/players
    }
    return [k,{wins,gained,lost,timeouts,value,counts}]
  }))
  const losses=trials.filter(t=>t.methods)
  const search=Object.fromEntries(['reference','patient','paired'].map(k=>[k,tally(losses,k)]))
  return {live,search,seats:trials.length,losses:losses.length}
}
function select(history){
  const choices=Object.keys(variants)
  if(!history.length)return choices[0]
  const {live}=stats(history)
  return choices.sort((a,b)=>live[b].value-live[a].value)[0]
}
export function frozen(){
  const model=read(join(dir,'model.json')),summary=read(join(dir,'summary.json'))
  assert.equal(summary.revision,revision)
  assert.equal(digest(model),summary.model)
  assert.equal(model.gate.version,5)
  assert.deepEqual(summary.terrains,loadFrozen(24).summary.terrains)
  return {dir,model,summary}
}
export function train(verify=false){
  const {rows,info}=load(),{fields}=info
  const plan={revision,source:digest(info),variants,warmup:12,multiplier:2}
  write(dir,'plan',plan,verify)
  const samples=examples(rows,fields),history=[]
  let prev=digest(plan)
  for(let n=plan.warmup;n<=24;n++){
    const {legacy,model:predictor,receipt}=checkpoint(n)
    const {gates,rank}=fit(samples.slice(0,n*9),fields),selected=select(history)
    const terrains=[...new Set(rows.slice(0,n*9).map(t=>t.terrain))]
    assert.deepEqual(terrains,receipt.terrains)
    const record={n,prev,selected,gates,rank,terrains,prior:receipt.hash}
    write(dir,'before-'+n,record,verify)
    if(n===24){
      const model={shared:legacy.model.shared,gate:gates[selected]}
      write(dir,'model',model,verify)
      const summary={revision,prev,selected,model:digest(model),rank:digest(rank),terrains,
        checkpoint:digest(record),...stats(history)}
      write(dir,'summary',summary,verify)
      console.log(JSON.stringify({dir,...summary,terrains:terrains.length}))
      return
    }
    const old=read(join(prior,'through-'+n+'.json'))
    assert.equal(old.frozen,digest(legacy.summary))
    const results=rows.slice(n*9,n*9+9).map((row,j)=>{
      const {id,seat,terrain,q,trials}=row,{players,original}=q
      assert.ok(!terrains.includes(terrain))
      assert.deepEqual([id,seat,original],[old.trials[j].id,old.trials[j].seat,old.trials[j].original])
      const result=({arm,...more})=>{
        const {win,timeout,hash}=arm==='keep'?original:trials[arm].result
        return {arm,win,timeout,hash,...more}
      }
      const outcomes={base:result({arm:'keep'}),hire:result({arm:q.options.hire?'hire':'keep'})}
      for(const [name,gate] of Object.entries(gates))outcomes[name]=result(decide(gate,row))
      outcomes.active=outcomes[selected]
      const trial={id,seat,players,terrain,outcomes}
      if(!original.win){
        const order=old.trials[j].search.plans.active,budget=original.actions*plan.multiplier
        const paired=reorder(rank,predictor,row,order)
        const run=(list,mode='reference')=>allocate(q,list,predictor,mode,budget,k=>archive(trials[k]))
        trial.methods={reference:run(order),patient:run(order,'patient'),paired:run(paired)}
        trial.paired=paired
      }
      return trial
    })
    history.push(...results)
    const block={n,checkpoint:digest(record),selected,results,...stats(history)}
    write(dir,'through-'+n,block,verify)
    prev=digest(block)
    console.log(JSON.stringify({n,selected,seats:history.length,won:block.live.active.wins,
      saved:block.search.paired.wins}))
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  train(v.verify)
}
