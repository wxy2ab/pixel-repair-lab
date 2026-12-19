// Retrospective only. Test the exact forecast used at the first live
// intervention against the next main engagement on BOTH continuations.
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {trials,unseen} from './mistvale-evolution-joint-student-games.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {context} from './mistvale-evolution-joint-search.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {clusters} from './mistvale-evolution-rendezvous-clusters.mjs'
import {clashes} from './mistvale-evolution-rendezvous-labels.mjs'
import {errors} from './mistvale-evolution-rendezvous-learn.mjs'

export function locate(events,seat,n,offset,round,zones){
  const target=clusters(events.filter(e=>e.offset>=offset),seat).earliest?.center
  if(!target)return {status:'none'}
  const lead=target.clock-round+1
  assert.ok(lead>=1)
  if(lead>5)return {status:'late',lead}
  const tested=zones.map(z=>errors(z,target,seat,n))
  const rank=tested.findIndex(t=>t.hit)
  return {target,lead,tested,status:rank===0?'first':rank>0?'alternate':tested.some(t=>t.correct)?'far':'opponent'}
}
function forecast(M,job,start,model){
  const {proof:{row:{config,seat}},base}=job
  const g=open(config),seen=new Set()
  let history=[],last=0
  try{
    g.s.rng>>>=0
    for(const [i,[k,r,a]] of base.trace.entries()){
      assert.equal(k,g.side)
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(k===seat&&r!==last){
        const v=g.view()
        v.config.seed=0
        if(r===start.round){
          assert.equal(i,start.offset)
          const state=context(M,v,history,model)
          assert.equal(digest(state.x),digest(start.x))
          return state.forecast.zones
        }
        history=[...history.slice(-2),sighting(M,v)]
        last=r
      }
      g.act(a)
    }
    throw Error('Missing turn')
  }finally{g.dispose()}
}
export function audit(verify=false){
  const group='dev-19'
  unseen(group)
  const db=trials.readTrial(group,'student')
  const {dir:home}=trained(),{model}=loadModel()
  const plan={group,source:db.summary.hash,revision:version([import.meta.url,'mistvale-evolution-joint-search.mjs',
    'mistvale-evolution-rendezvous-clusters.mjs','mistvale-evolution-rendezvous-labels.mjs'])}
  const key=digest(plan),dir=join(home,group,'contact',key)
  const M=runtime(),restore=installKnownForts(M)
  try{
    const rows=[]
    for(const job of db.jobs){
      const {row,data}=trials.unpack(job)
      const e=data.events[0]
      if(!e)continue
      const {seat,players,i,results:{control,trial}}=row
      const zones=forecast(M,job,e,model)
      const describe=(base,win)=>locate(clashes(M,{proof:job.proof,base:{...base,win}}),
        seat,players,e.offset,e.round,zones)
      rows.push({i,seat,players,mode:e.proposal.mode,round:e.round,nearby:e.x.nearby,zones,
        change:Number(trial.win)-Number(control.win),original:describe(job.base,control.win),
        changed:describe(data,trial.win)})
    }
    const describe=(set,k)=>Object.fromEntries([...Map.groupBy(set,t=>t[k].status)].map(([s,a])=>
      [s,[a.length,a.filter(t=>t.change>0).length,a.filter(t=>t.change<0).length]]))
    const groupBy=set=>({count:set.length,original:describe(set,'original'),changed:describe(set,'changed')})
    const summary={key,hash:digest(rows),columns:['starts','gained','lost'],all:groupBy(rows),
      before:groupBy(rows.filter(t=>!t.nearby)),formation:groupBy(rows.filter(t=>t.mode==='zone0'))}
    write(dir,'plan',plan,verify)
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{restore()}
}
if(import.meta.main)audit(process.argv.includes('--verify'))
