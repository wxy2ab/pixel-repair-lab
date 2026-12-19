// One observation per opponent per own opening, ending at the first
// local exchange. Labels are future team activity, never an order forecast.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {outcomes} from './mistvale-evolution-rendezvous-outcomes.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {directions,readIntent} from './mistvale-evolution-maneuver-intent.mjs'
const revision=version([import.meta.url,...['maneuver-intent','rendezvous-zones','rendezvous-observe',
 'rendezvous-sight','rendezvous-learn','rendezvous-outcomes','rendezvous-labels'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/maneuver-intent',revision)
export const inputs=['clock','position','x']
export function target(events,seat,actor,offset,round){
  const us=new Set(),them=new Set()
  for(const e of events){
    if(e.offset<offset||e.actor!==actor)continue
    const step=1+e.round-round-Number(actor<seat)
    if(step>4)break
    assert.ok(step>=1)
    if(e.defender===seat)us.add(e.from.id)
    else them.add(e.from.id)
  }
  // A two-unit threat to us has priority. An isolated attack on us while
  // concentrating on a third player is labelled as pressure elsewhere.
  return us.size>=2?'press':them.size>=2?'elsewhere':us.size?'probe':'quiet'
}
export function predictFrames(rows,model=null){
  return rows.map(r=>{
    const history=[]
    return r.frames.map(({offset,observation:o})=>{
      history.push(o)
      if(history.length>3)history.shift()
      const teams=directions(history)
      assert.equal(teams.length,o.players-1)
      return {offset,round:o.round,players:o.players,teams:teams.map(t=>{
        const {side,axis,gap,seen,near}=t
        if(!model)return t
        const scores=Object.fromEntries(inputs.map(k=>[k,readIntent(model[k],t[k])]))
        return {side,axis,gap,near,seen,scores}
      })}
    })
  })
}
export function label(rows,obs,events){
  const samples=[]
  for(const [j,r] of rows.entries()){
    const {seat,id,terrain:key}=r,shots=events[j]
    const contact=shots.find(t=>t.actor===seat||t.defender===seat)
    for(const frame of obs[j]){
      const {offset,round,players,teams}=frame
      if(contact&&offset>contact.offset)break
      // Same clock time for every comparison. No knowledge of the actual
      // first exchange is required to assess a live frame.
      if(round<3)continue
      for(const t of teams){
        const truth=target(shots,seat,(seat+t.side)%players,offset,round)
        samples.push({key,id,round,players,truth,...t})
      }
    }
  }
  return samples
}
function truth(d){
  const r=outcomes(d),events=packed(join(r.dir,'events.json.gz'))
  assert.equal(digest(events),r.seal.events)
  return {events,seal:r.seal}
}
const classes=['press','elsewhere','probe']
export function train(verify=false){
  const d=frames('train'),t=truth(d)
  const rows=label(d.rows,predictFrames(d.rows),t.events)
  const terrains=[...new Set(rows.map(t=>t.key))]
  assert.equal(terrains.length,108)
  const plan={revision,terrains,source:d.seal,truth:t.seal,n:rows.length}
  const model={}
  for(const k of inputs){
    model[k]=classes.map((_,i)=>{
      const samples=rows.map(t=>({key:t.key,x:t[k],y:classes.map((_,j)=>+(classes[(i+j)%3]===t.truth))}))
      return fit(samples,{seed:147+i,leaf:24,depth:10,trees:24,draws:18})
    })
  }
  const seal={key:digest([plan,model]),n:rows.length}
  const frozen=verify||existsSync(join(dir,'seal.json'))
  write(dir,'plan',plan,frozen)
  write(dir,'model',model,frozen)
  write(dir,'seal',seal,frozen)
  console.log(JSON.stringify({dir,seal}))
  return {plan,model,seal}
}
export function frozen(){
  const plan=read(join(dir,'plan.json')),model=read(join(dir,'model.json')),seal=read(join(dir,'seal.json'))
  assert.equal(plan.revision,revision)
  assert.equal(digest([plan,model]),seal.key)
  return {plan,model,seal}
}
export function stats(rows,k){
  const n=rows.length
  if(!n)return {n}
  const sum=f=>rows.reduce((s,t)=>s+f(t),0)
  const score=t=>t.scores[k].press
  const trials=[...Map.groupBy(rows,t=>t.id+'@'+t.round).values()].filter(a=>a.length>1&&
    a.some(t=>t.truth==='press')&&a.some(t=>t.truth!=='press'))
  const top=f=>trials.reduce((s,a)=>{
    const high=Math.max(...a.map(f)),same=a.filter(t=>f(t)===high)
    return s+same.filter(t=>t.truth==='press').length/same.length
  },0)
  return {n,committed:sum(t=>+(t.truth==='press')),predicted:sum(score),
    brier:sum(t=>(score(t)-Number(t.truth==='press'))**2)/n,
    multi:sum(t=>[...classes,'quiet'].reduce((s,c)=>s+(t.scores[k][c]-Number(t.truth===c))**2,0))/n,
    windows:trials.length,correct:top(score),nearest:top(t=>-t.gap)}
}
export function report(rows){
  const summary=items=>Object.fromEntries(inputs.map(k=>[k,stats(items,k)]))
  return {all:summary(rows),far:summary(rows.filter(t=>!t.near)),
    visibleFar:summary(rows.filter(t=>t.seen&&!t.near)),near:summary(rows.filter(t=>t.near)),
    unseen:summary(rows.filter(t=>!t.seen))}
}
export function evaluate(verify=false){
  const {plan,model,seal}=frozen()
  const rows=[],keys=new Set(plan.terrains),sources=[]
  for(const name of ['dev-17','dev-18']){
    const data=frames(name)
    const terrains=new Set(data.rows.map(t=>t.terrain))
    assert.equal(terrains.size,36)
    for(const t of terrains){assert.ok(!keys.has(t));keys.add(t)}
    const obs=predictFrames(data.rows,model)
    const check=verify||existsSync(join(dir,name+'.json'))
    write(dir,name,{source:data.seal,model:seal.key,hash:digest(obs),obs},check)
    const t=truth(data)
    sources.push({name,frames:data.seal,truth:t.seal,observations:digest(obs)})
    rows.push(...label(data.rows,obs,t.events))
  }
  const result={model:seal.key,source:sources,hash:digest(rows),...report(rows)}
  const locked=verify||existsSync(join(dir,'summary.json'))
  write(dir,'rows',rows,locked)
  write(dir,'summary',result,locked)
  console.log(JSON.stringify({all:result.all,far:result.far.x}))
  return result
}
if(import.meta.main){
  const verify=process.argv.includes('--verify')
  train(verify)
  evaluate(verify)
}
