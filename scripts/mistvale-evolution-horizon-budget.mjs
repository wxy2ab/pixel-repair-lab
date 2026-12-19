// Bounded search on a completed LOSS. Only the original play and first
// legal alternatives are public. A completed failed rollout can inform the
// next allocation. An overrun ends the search without revealing its result.
import assert from 'node:assert/strict'
import {context} from './mistvale-evolution-horizon-learn.mjs'

export function observation(row,prior){
  const options=prior.map(({arm,offset})=>['once/'+arm,offset])
  for(const [arm,r] of Object.entries(row.results)){
    const offer=r.changes[0]
    if(offer)options.push([arm,offer.offset])
  }
  const {actions,rounds}=row.original
  assert.ok(!row.original.win&&actions>0&&rounds>0)
  assert.equal(new Set(options.map(p=>p[0])).size,options.length)
  for(const [,offset] of options)assert.ok(Number.isInteger(offset)&&offset>=0&&offset<actions)
  return {actions,rounds,context:context(row),offsets:Object.fromEntries(options)}
}

export function sample(q,results){
  const trials={}
  for(const arm of Object.keys(q.offsets)){
    const {win,actions}=results[arm]
    assert.ok(Number.isSafeInteger(actions)&&actions>q.offsets[arm]&&typeof win==='boolean')
    trials[arm]={win,actions}
  }
  return {q,trials}
}

// Interpolate between absolute command duration and duration relative to
// the old game. An old short loss may be expensive to turn into a win.
// Weight affinities continuously, downweight a conflicting sibling win
// and never condition on future commands of the current candidate.
function neighbors(history,q,misses){
  return history.map(({q:old,trials})=>{
    const matches=old.context.reduce((s,x,i)=>s+Number(x===q.context[i]),0)
    const sameSize=old.context[0]===q.context[0]
    const length=Math.abs(Math.log(old.rounds/q.rounds))
    let weight=(.4+.12*matches)*(sameSize?1.3:1)/(1+length)
    for(const miss of misses){
      const obs=trials[miss.arm]
      if(!obs)continue
      weight*=obs.win?.4:1+.35/(1+Math.abs(obs.actions/old.actions-miss.spent/q.actions))
    }
    const scale=(q.actions/old.actions)**.65*(Number(q.context[0])/Number(old.context[0]))**.35
    return {weight,old,trials,scale}
  })
}

// Approximate two-rollout lookahead by evaluating both arms on the same
// historical board. Credit the second only for affordable wins after the
// first actually lost there. This handles highly correlated alternatives.
export function order(history,q,remaining,misses=[]){
  const options=Object.keys(q.offsets).filter(a=>!misses.some(m=>m.arm===a))
  const rows=neighbors(history,q,misses)
  function duration(r,arm){
    return Math.max(q.offsets[arm]+1,r.trials[arm].actions*r.scale)
  }
  function estimate(first,second){
    let wins=0,count=0,cost=0
    for(const r of rows){
      const t=r.trials[first],other=second&&r.trials[second]
      if(!t||second&&!other)continue
      const d=Math.abs(q.offsets[first]/q.actions-r.old.offsets[first]/r.old.actions)
      const w=r.weight/(1+2*d)
      const time=duration(r,first)
      count+=w
      cost+=w*Math.min(1,time/remaining)
      if(second){
        if(t.win||!other.win)continue
        if(time+duration(r,second)<=remaining)wins+=w
      }else if(t.win&&time<=remaining)wins+=w
    }
    // Shrink rare choices toward a modest common prior. A completely
    // unseen second arm cannot provide evidence of extra return.
    if(second)return wins/(count+7)
    return {p:(wins+Math.min(1,remaining/q.actions))/(count+7),
      cost:(cost+4*Math.min(1,q.actions/remaining))/(count+4)}
  }
  return options.map(arm=>{
    const {p,cost}=estimate(arm)
    let backup=null,extra=0
    for(const b of options){
      if(b===arm)continue
      const gain=estimate(arm,b)
      if(gain>extra){backup=b;extra=gain}
    }
    const feasible=q.offsets[arm]<remaining
    return {arm,p,cost,backup,extra,score:feasible?p+.7*extra-.03*cost:-1}
  }).sort((a,b)=>b.score-a.score)
}

export function allocate(history,q,limit,execute){
  assert.ok(Number.isSafeInteger(limit)&&limit>=1)
  const misses=[],log=[]
  let left=limit,won=false,cut=false
  while(left){
    const best=order(history,q,left,misses)[0]
    if(!best||best.score===-1)break
    const response=execute(best.arm,left)
    if(!response){
      log.push({best,left,spent:left,cut:true})
      left=0
      cut=true
      break
    }
    const {actions,win}=response
    assert.ok(Number.isSafeInteger(actions)&&actions>q.offsets[best.arm]&&actions<=left&&typeof win==='boolean')
    log.push({best,left,spent:actions,win})
    left-=actions
    if(win){won=true;break}
    misses.push({arm:best.arm,spent:actions})
  }
  return {won,cut,spent:limit-left,log}
}
