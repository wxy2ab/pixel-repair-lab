// Three previously inspected development batches and three replication
// batches, disjoint from all map families used for prediction training.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {stats,accuracy} from './mistvale-evolution-rendezvous-forecast.mjs'
import {errors,frozen} from './mistvale-evolution-rendezvous-learn.mjs'
import {frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {trained,readLane,dir as model} from './mistvale-evolution-rendezvous-lane-fit.mjs'

const dir=join(model,'evidence',version([import.meta.url]))
const percent=(a,b)=>b?a/b:null
const hits=r=>!!r.actual&&errors(r.prediction.zones[0],r.actual,r.seat,r.players).hit
const lead=r=>r.actual?.step>=3
export function paired(rows,draws=10000){
  const map=new Map()
  for(const r of rows){
    if(!map.has(r.i))map.set(r.i,{n:r.players,total:0,change:0,base:0})
    const item=map.get(r.i)
    assert.equal(item.n,r.players)
    if(!lead(r))continue
    const known=p=>+errors(p,r.actual,r.seat,r.players).hit
    const newHit=known(r.prediction.zones[0])
    item.total++
    item.change+=newHit-known(r.previous.zones[0])
    item.base+=newHit-known(r.prediction.baseline)
  }
  const strata=Array.from(Map.groupBy(map.values(),m=>m.n).values())
  const vsOld=[],vsLine=[]
  let seed=872105
  for(let i=0;i<draws;i++){
    let n=0,old=0,line=0
    for(const g of strata)for(let j=0;j<g.length;j++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      const t=g[Math.floor(seed/4294967296*g.length)]
      n+=t.total;old+=t.change;line+=t.base
    }
    if(n){vsOld.push(100*old/n);vsLine.push(100*line/n)}
  }
  function interval(v){
    v.sort((a,b)=>a-b)
    return v.length?[v[Math.floor(v.length*.025)],v[Math.ceil(v.length*.975)-1]]:null
  }
  return {maps:map.size,draws,vsOld:interval(vsOld),vsLine:interval(vsLine)}
}
export function alerts(rows,confidence=.6){
  const selected=rows.filter(t=>t.prediction.chance>=.5&&t.prediction.zones[0].score>=confidence)
  const count=set=>({all:set.length,maps:new Set(set.map(t=>t.i)).size,seats:new Set(set.map(t=>t.id)).size,
    events:set.filter(r=>r.actual).length,hits:set.filter(hits).length,
    long:set.filter(lead).length,longHits:set.filter(r=>lead(r)&&hits(r)).length})
  const first=new Map()
  for(const t of selected)if(!first.has(t.id))first.set(t.id,t)
  return {all:count(selected),first:count([...first.values()])}
}
export function summarize(rows){
  const report=stats(rows),window=rows.filter(lead)
  const previous=accuracy(window.map(r=>({...r,prediction:r.previous})))
  const groups={}
  for(const [k,group] of Map.groupBy(window,r=>r.players)){
    const t=accuracy(group)
    groups[k]={count:t.count,hits:t.top.hits,any:t.any,exact:t.top.exact,median:t.top.median}
  }
  const precision=percent(report.detected,report.called),recall=percent(report.detected,report.contacts)
  return {report,previous,groups,precision,recall,alerts:alerts(rows),paired:paired(rows)}
}
export function run(verify=false){
  const {seal}=trained(),used=new Set(frozen().plan.terrains),groups=[],inputs=[]
  for(let i=5;i<=10;i++){
    const group='dev-'+i
    const data=frames(group),db=readLane(group)
    const maps=new Set(data.rows.map(t=>t.terrain))
    assert.equal(maps.size,36)
    for(const k of maps){
      assert.ok(!used.has(k),'Repeated terrain')
      used.add(k)
    }
    assert.equal(db.summary.model,seal.model)
    assert.equal(db.summary.source,digest(data.seal))
    const unique=new Set(db.rows.map(t=>t.id))
    assert.equal(unique.size,108)
    groups.push(db.rows)
    inputs.push([group,digest(db.summary)])
  }
  const summary={inputs,model:seal.model,exploration:summarize(groups.slice(3).flat()),
    replication:summarize(groups.slice(0,3).flat()),all:summarize(groups.flat())}
  write(dir,'summary',summary,verify)
  assert.deepEqual(read(join(dir,'summary.json')),summary)
  console.log(dir)
  for(const k of ['exploration','replication','all']){
    const {report:r,previous:p,paired,alerts,precision,recall}=summary[k],t=r.early
    console.log(JSON.stringify({k,frames:r.frames,seats:r.seats,maps:r.maps,n:t.count,
      line:t.baseline.hits,first:p.top.hits,top:t.top.hits,any:t.any,near:t.top.near,
      median:t.top.median,p90:t.top.p90,lead:t.etaMAE,precision,recall,paired,alerts}))
  }
  return summary
}
if(import.meta.main)run(process.argv.includes('--verify'))
