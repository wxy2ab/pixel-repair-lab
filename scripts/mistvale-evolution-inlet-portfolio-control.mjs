// Transfer the estimated cost and incremental success of retrying a
// failed position to the existing optimizer. Preserve its two moves.
import assert from 'node:assert/strict'
import {choices,propose} from './mistvale-evolution-inlet-portfolio-train.mjs'
import {limit,spend,priority} from './mistvale-evolution-inlet-portfolio-budget.mjs'
import {retry} from './mistvale-evolution-inlet-pivot-train.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'

export function priorities(t,heads){
  const {rule,race,invest,enlist,offers,paid}=t
  const base=t.results.base,s={rule,race,invest,enlist,offers,paid,results:{base}}
  const y=propose(heads.search,s)
  const a=retry(heads.old,s),b=a==='guild'?'caravan':'guild'
  const plans=y?choices(y,'joint'):[{a,b,first:0,both:0,openingCost:2400,commands:4800}]
  const old=plans.find(p=>p.a===a&&p.b===b)
  const next=plans.find(p=>p.a===a)
  assert.ok(old&&next)
  return {i:t.i,seat:t.seat,base,old,next}
}
export const modes=['previous','reorder','prioritize','alternate','allocate']
export function charge(picks,rows,task,scale=limit){
  const group=picks.map((t,j)=>({...t,j})).filter(t=>t.base.win===(task==='polish'))
  const reports={},traces={}
  for(const method of modes){
    const swap=['alternate','allocate'].includes(method)
    const jobs=group.map(({i,seat,base,old,next,j})=>({i,seat,base,plan:swap?next:old,j}))
    // Reorder always grants one attempt to each seat before retrying,
    // as long as the budget suffices for the first pass.
    if(method==='reorder'||method==='alternate')
      jobs.sort((x,y)=>priority(y.plan,true)-priority(x.plan,true))
    const ranked=method==='prioritize'||method==='allocate'
    const {events,stats}=spend(jobs,scale*group.length,ranked,(j,k)=>rows[jobs[j].j].results[k])
    reports[method]=stats;traces[method]=events
  }
  return {reports,traces}
}
export function measure(rows,heads){
  const picks=rows.map(t=>priorities(t,heads))
  const stats={},traces={}
  for(const k of ['polish','rescue']){
    const r=charge(picks,rows,k)
    stats[k]=r.reports;traces[k]=r.traces
  }
  return {stats,traces,picks}
}
export function adapt(history){
  const out={changes:[]}
  for(const k of ['polish','rescue']){
    const prior=history.slice(-8).map(t=>t[k])
    const a=prior.map(p=>p.previous)
    let best=0
    out[k]='previous'
    for(const m of modes.slice(1)){
      const net=prior.map((p,j)=>p[m].two-a[j].two)
      const gain=net.reduce((s,v)=>s+v,0)
      const dispersion=Math.sqrt(net.reduce((s,v)=>s+v*v,0))
      const score=gain-dispersion*.5
      if(net.filter(v=>v>0).length>=2&&score>best){
        out[k]=m;best=score
      }
    }
    const last=prior.slice(-3)
    if(out[k]!=='previous'&&last.length===3&&last.every(p=>p[out[k]].two<p.previous.two)){
      out.changes.push(k+'-regression');out[k]='previous'
    }
  }
  return out
}
export function result(a,selection){
  return {selection,picks:digest(a.picks),traces:digest(a.traces),stats:a.stats}
}
