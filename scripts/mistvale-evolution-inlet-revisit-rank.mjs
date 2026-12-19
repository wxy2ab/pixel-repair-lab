import assert from 'node:assert/strict'
import {methods} from './mistvale-evolution-inlet-revisit-policy.mjs'

export function improves(before,after){
  return after.win&&(!before.win||after.rounds<=before.rounds&&after.losses<=before.losses&&
    (after.rounds<before.rounds||after.losses<before.losses))
}
const fix=v=>Math.round(v*1e6)/1e6
const sum=(ts,f)=>ts.reduce((s,t)=>s+f(t),0)
export function fit(history,index){
  assert.ok(history.every(t=>t.index<index))
  const rows=history.map(t=>{
    const {method,x,depth,before,after}=t
    return {method,x,depth,won:before.win,hit:improves(before,after),
      duplicate:before.hash===after.hash,lost:before.win&&!after.win}
  })
  return {index,rows}
}
function value(model,{method,x,depth},won){
  const samples=model.rows.filter(t=>t.method===method)
  const weight=t=>(t.won===won?1:.18)*(t.x.urgent>0===(x.urgent>0)?1:.6)*
    (t.x.pairs>0===(x.pairs>0)?1:.5)/(1+.15*Math.abs(depth-t.depth))
  const mass=sum(samples,weight)
  const credit=sum(samples,t=>weight(t)*(Number(t.hit)-.4*t.duplicate-.35*t.lost))
  return (credit+.5)/(mass+3)+.26/Math.sqrt(1+mass)
}
// Back up from the last controllable contact. Alternate the type of
// intervention. A new best trajectory supplies the next set of states.
export function propose(model,points,parent,attempts,edits){
  const used=new Set(attempts.map(t=>t.round+'/'+t.method))
  const end=points.at(-1)?.round
  const choices=[]
  const methodsUsed=Object.groupBy(attempts,t=>t.method)
  const won=parent.win
  for(const point of points){
    const {round,x}=point,depth=end-round
    const changed=edits.some(t=>t.round===round)
    for(const method of methods){
      if(used.has(round+'/'+method)||changed)continue
      if(method!=='advance'&&!x.pairs)continue
      const local=attempts.filter(t=>t.round===round)
      const known=value(model,{method,x,depth},won)
      const contact=(x.urgent?.13:0)+(x.lord?.15:0)+Math.min(x.pairs,3)*.045
      const appropriate=method==='advance'?(x.pairs?.03:.14):
        method==='ordinary'?(x.urgent?.13:0):x.ready>=3?.18:.05
      const diverse=.35/(1+(methodsUsed[method]?.length??0))
      const back=attempts.length%3===2
      const range=back?Math.min(depth,10)*.07:-.093*depth
      const score=fix(known+contact+appropriate+diverse+range-.18*local.length)
      choices.push({round,x,method,depth,score})
    }
  }
  choices.sort((a,b)=>b.score-a.score||b.round-a.round)
  return choices[0]
}
export function amend(edits,proposal){
  assert.ok(!edits.some(t=>t.round===proposal.round))
  const {round,method}=proposal
  return [...edits,{round,method}].sort((a,b)=>a.round-b.round)
}
