// Descriptive statistics conditional on the decisions already taken.
// There is no calibration or model update here.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {root} from './mistvale-evolution-inlet-lookout-contact.mjs'

export function selections(rows){
  const seen=rows.filter(t=>t.pred)
  const breakdown=part=>{
    const sum=f=>part.reduce((s,t)=>s+Number(f(t)),0)
    const expected=k=>Number(sum(t=>t.pred.p[k]).toFixed(3))
    const brier=k=>part.length?sum(t=>(t.pred.p[k]-Number(t.results.base.win))**2)/part.length:null
    return {n:part.length,forecastLookout:expected('lookout'),forecastCore:expected('core'),
      brierLookout:brier('lookout'),brierCore:brier('core'),
      continued:sum(t=>t.results.base.win),lookout:sum(t=>t.results[t.routes.lookout].win),
      core:sum(t=>t.results[t.routes.core].win)}
  }
  const changed=seen.filter(t=>t.routes.lookout!=='base')
  const flips=changed.filter(t=>t.results.base.win!==t.results[t.routes.lookout].win)
  return {allObserved:breakdown(seen),sameObservation:breakdown(seen.filter(t=>t.point===t.offset)),
    earlierObservation:breakdown(seen.filter(t=>t.point<t.offset)),
    otherOpening:breakdown(seen.filter(t=>t.opening!=='base')),selected:breakdown(changed),
    flips:flips.map(t=>({i:t.i,seat:t.seat,opening:t.opening,round:t.round,observed:t.observed,
      arm:t.routes.lookout,p:t.pred.p.lookout,gain:t.results[t.routes.lookout].win,
      timeout:t.results[t.routes.lookout].timeout}))}
}

export function review(name,begin,end){
  let previous=digest(get(root,'ticket')),latest=null
  const all=[]
  for(let i=begin;i<=end;i++){
    const label=name+'-'+i
    if(!existsSync(join(root,'closed-'+label+'.json')))break
    const stamp=get(root,'closed-'+label),rows=get(root,label)
    assert.deepEqual([stamp.previous,stamp.rows,rows.length],[previous,digest(rows),36])
    all.push(...rows)
    previous=digest(stamp)
    latest={through:i,opening:stamp.all.lookout.all,comparison:stamp.all.contrast.all}
  }
  return {name,...latest,...selections(all)}
}

if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  for(const args of [['historical',1,6],['reserved',204,210]])console.log(JSON.stringify(review(...args)))
}
