// Estimate an earlier branch by what the later player can actually
// do from it. Never pick a continuation using that same map's labels.
import assert from 'node:assert/strict'
import {estimate,actions} from './mistvale-evolution-inlet-grid-fit.mjs'
import {windowFor} from './mistvale-evolution-inlet-grid-view.mjs'
import {select,defaultArm} from './mistvale-evolution-inlet-grid-player.mjs'

function table(rows,g,w,ref){
  const heads=[],evidence={}
  for(const a of actions(g,w))if(a!==ref&&rows.every(t=>Object.hasOwn(t.results,a))){
    const {head,evidence:stats}=estimate(rows,g,w,a)
    evidence[a]=stats
    if(head)heads.push(head)
  }
  return {heads,evidence}
}
export function lift(rows,g){
  const [early,later]=windowFor(g)
  if(!later)return {training:rows,decisions:[]}
  const ref=later==='enlist'?'base':'raid'
  const byMap=Map.groupBy(rows,t=>t.i),decisions=[],training=[]
  for(const [i,affected] of byMap){
    const others=rows.filter(r=>r.i!==i)
    const {heads}=table(others,g,later,ref)
    const m={groups:{[g]:{[later]:heads}}}
    for(const t of affected){
      const a=select(m,g,later,t.windows[later]?.x)
      decisions.push({i,seat:t.seat,early,later,ref,a,trainedMaps:byMap.size-1})
      // Keep the original early snapshot. Only its outcome label changes.
      training.push({...t,results:{...t.results,[ref]:t.results[a]}})
    }
  }
  return {training,decisions}
}
export function backward(rows,index){
  assert.ok(rows.every(t=>t.index<index),'Future outcome in backward fit')
  const groups={},evidence={},decisions=[]
  for(const [g,history] of Map.groupBy(rows,t=>t.group)){
    const [early,later]=windowFor(g)
    const {training,decisions:choices}=lift(history,g)
    const root=table(training,g,early,defaultArm(g))
    decisions.push(...choices)
    groups[g]={[early]:root.heads}
    evidence[g]={[early]:root.evidence}
    if(later){
      const end=table(history,g,later,later==='enlist'?'base':'raid')
      groups[g][later]=end.heads
      evidence[g][later]=end.evidence
    }
  }
  return {model:{index,groups},evidence,decisions}
}
