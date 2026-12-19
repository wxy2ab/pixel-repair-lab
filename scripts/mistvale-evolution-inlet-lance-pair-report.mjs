// Read only closed SEARCH prefixes. Verifies the producer/model links
// before displaying any counts. This command does not open the DEV league.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as control,start,limit,source} from './mistvale-evolution-inlet-lance-control.mjs'
import {root as direct} from './mistvale-evolution-inlet-lance-pair-direct.mjs'
import {root as forks} from './mistvale-evolution-inlet-lance-fork.mjs'
import {root as study} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {root as depth} from './mistvale-evolution-inlet-lance-depth-study.mjs'
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
function verifyDirect(j,s){
  const dir=join(direct,'map-'+j)
  const t=get(dir,'ticket'),r=get(dir,'rows')
  eq([s.data.key,s.data.rows,s.data.model,s.data.summary],[digest(t),digest(r),digest(get(dir,'model')),r.summary])
  eq([t.j,t.chain,t.stamp],[j,s.chain,s.stamp])
  for(const [k,q] of r.choices.entries()){
    const {routes}=t.locked.proposals[k]
    for(const arm of ['auto','old','shoal'])eq(q[arm],r.seen[k][routes[arm]])
  }
  const sum=r.summary,chosen=r.runs[t.locked.mode]
  eq([chosen.hit,chosen.cap,chosen.spent],[sum.shared,sum.budget,sum.sharedSpent])
  eq(r.original.reduce((z,t)=>z+t.cap,0),sum.budget)
  eq(r.log.reduce((z,t)=>z+t.y.actions,0),sum.fullCost)
}
export function report(){
  const first=get(direct,'plan'),task=get(forks,'plan')
  eq([first.control,task.parent,task.split,first.start],[digest(get(control,'plan')),digest(first),'search',start])
  let incoming=0,scored=0,followed=0,chain=digest(first),after=digest(task),last=null
  const live={},extra={unsolved:0,edited:0,attempts:0,ranked:0,other:0,recovered:0,actions:0}
  for(let j=start;j<limit;j++){
    const tag='closed-'+j
    if(!has(control,tag))break
    incoming++
    if(!has(direct,tag))continue
    const s=get(direct,tag),src=source(j)
    eq([s.j,s.chain,s.stamp],[j,chain,src.stamp])
    eq(!!s.data,!!src.m.config.townLimits?.actions)
    scored++
    if(s.data){
      verifyDirect(j,s)
      for(const [k,v] of Object.entries(s.data.summary))live[k]=(live[k]??0)+v
      last=j
    }
    eq(s.total,live)
    chain=digest(s)
    if(!has(forks,tag))continue
    const f=get(forks,tag)
    eq([f.j,f.up,f.chain],[j,chain,after])
    for(const row of f.rows){
      const ts=row.trials
      extra.unsolved++
      extra.edited+=+(ts.length>0)
      extra.attempts+=ts.length
      extra.actions+=ts.reduce((z,t)=>z+t.y.actions,0)
      extra.ranked+=+!!ts[0]?.y.win
      extra.other+=+!!ts[1]?.y.win
      extra.recovered+=+ts.some(t=>t.y.win)
    }
    eq(f.total,extra)
    followed++;after=digest(f)
  }
  let page=9,d=digest(get(depth,'through-9'))
  const later=[]
  while(has(depth,'through-'+(page+1))){
    const r=get(depth,'through-'+(++page))
    eq([r.chain,r.j,r.source],[d,page,digest(get(study,'series-'+page))])
    d=digest(r)
    later.push({page,totals:r.totals})
  }
  return {split:'search',start,incoming,scored,followed,last,live,extra,later}
}
if(import.meta.main)console.log(JSON.stringify(report(),null,2))
