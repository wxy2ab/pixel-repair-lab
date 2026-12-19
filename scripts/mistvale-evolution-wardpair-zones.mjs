// Replay a shared public prefix. Produce a single zone per preselected
// pressure direction before joining the first hostile attack label.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {baseline,get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {book,home} from './mistvale-evolution-wardpair-games.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {sector} from './mistvale-evolution-wardpair-sector.mjs'
const revision=version([import.meta.url,...['wardpair-sector','wardpair-contact','wardpair-games','march-field',
  'rendezvous-sight','relief-mask','rendezvous-zones'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const contact='a1b89a11350ca2d804fff0f7a3232852a753a9ef593e29cecab906fa0fd6b211'
export function forecast(M,src,t,p){
  const {data}=baseline(t,src),g=open(src.proof.row.config)
  try{
    for(const [,,a] of data.trace.slice(0,p.offset))assert.ok(g.act(a))
    assert.equal(g.side,t.seat)
    assert.equal(g.s.round,p.round)
    const v=g.view()
    v.config.seed=0
    const frame=sighting(masked(M),v)
    return p.lanes.map(({side,gate})=>({side,gate,proposed:sector(frame,side)}))
  }finally{g.dispose()}
}
export function compare(M,rows,arm){
  const results=[]
  for(const t of rows){
    const event=t.cases[arm].attacks.find(a=>a.incoming)
    if(!event)continue
    const e={x:event.from[0],y:event.from[1]}
    const error=plans=>Math.min(...plans.map(p=>M.distance(p,e)))
    const first=t.prediction[0],near=t.prediction.find(t=>t.side===event.side)
    const proposed=entry=>entry.proposed?.gate??entry.gate
    results.push({i:t.i,seat:t.seat,known:!!near?.proposed?.visible,
      prior:error(t.prediction.map(p=>p.gate)),next:error(t.prediction.map(proposed)),
      top:M.distance(first.gate,e),leading:M.distance(proposed(first),e)})
  }
  function stats(rows,before,after){
    const summary=k=>{
      const xs=rows.map(t=>t[k]).sort((a,b)=>a-b)
      return {within:xs.filter(d=>d<=3).length,mean:xs.length?xs.reduce((a,b)=>a+b)/xs.length:null,
        median:xs.length?(xs[Math.floor(xs.length/2)]+xs[Math.floor((xs.length-1)/2)])/2:null}
    }
    return {n:rows.length,prior:summary(before),next:summary(after),
      closer:rows.filter(t=>t[before]>t[after]).length,farther:rows.filter(t=>t[before]<t[after]).length}
  }
  return {results,top:stats(results,'top','leading'),all:stats(results,'prior','next'),
    visible:stats(results.filter(t=>t.known),'prior','next'),hidden:stats(results.filter(t=>!t.known),'prior','next')}
}
export function run(verify=false){
  const dbs=[33,34,35].map(book)
  const blocks=join(home,'contact',contact),seal=get(blocks,'summary')
  const plan={revision,sources:dbs.map(t=>[t.key,t.summary.hash]),contact,hash:seal.hash}
  const key=digest(plan),dir=join(home,'sector',key)
  write(dir,'plan',plan,verify)
  const M=runtime(),restore=installKnownForts(M),fetch=input(),pred=[]
  try{
    for(const db of dbs)for(const [j,t] of db.tasks.entries()){
      const p=db.rows[j].point
      if(p)pred.push({i:t.i,seat:t.seat,prediction:forecast(M,fetch(t),t,p)})
    }
  }finally{restore()}
  write(dir,'before',pred,verify)
  const rows=get(blocks,'rows')
  assert.equal(contact,seal.key)
  assert.equal(digest(rows),seal.hash)
  assert.equal(rows.length,pred.length)
  for(const [j,t] of rows.entries()){
    assert.deepEqual([t.i,t.seat],[pred[j].i,pred[j].seat])
    t.prediction=pred[j].prediction
  }
  const outcomes=Object.fromEntries(['base','pair','short','release'].map(k=>[k,compare(M,rows,k)]))
  write(dir,'summary',{key,forecast:digest(pred),outcomes},verify)
  const {results,...metrics}=outcomes.pair
  console.log(JSON.stringify({key,metrics,base:outcomes.base.top,release:outcomes.release.top}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
