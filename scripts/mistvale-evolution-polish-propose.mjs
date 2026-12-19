// The incumbent remains searchable even when every game is already won.
// Only offer rules whose first activation is at the proposed opportunity.
// Other retained paths must stay identical, not merely have the same score.
import assert from 'node:assert/strict'
import {accepts} from './mistvale-evolution-reactive-policy.mjs'
import {separate} from './mistvale-evolution-reactive-grow.mjs'
import {hashCode} from './mistvale-evolution-campaign-variants.mjs'
import {keyOf,apply,dominates} from './mistvale-evolution-polish-policy.mjs'

export function guard(f,rows){
  const quick=separate(f,rows)
  if(quick)return quick
  if(rows.some(r=>Object.keys(f).every(k=>r[k]===f[k])))return
  // Recover pairs missed by a greedy first split. Check the smaller
  // remaining groups first. Missing values do not satisfy a condition.
  const tests=Object.entries(f).flatMap(([k,v])=>[[k,1,v],[k,-1,v]])
  const sets=tests.map(test=>({test,matching:rows.filter(r=>accepts(r,test))}))
    .filter(t=>t.matching.length<rows.length).sort((a,b)=>a.matching.length-b.matching.length)
  for(const [i,a] of sets.entries())for(let j=i+1;j<sets.length;j++){
    const b=sets[j]
    if(a.matching.length+b.matching.length>rows.length)break
    if(!a.matching.some(r=>accepts(r,b.test)))return [a.test,b.test]
  }
}
function annotate(policy,events){
  const state={phase:0}
  return events.map(e=>{
    const phase=state.phase
    assert.equal(apply(policy,state,e),e.choice)
    return {...e,phase,after:state.phase}
  })
}
export function propose(policy,bank,history,target){
  const negative=new Map(),counts=new Map()
  const seen=new Set()
  for(const t of history){
    const role=t.rule.role
    counts.set(role,(counts.get(role)??0)+1)
    seen.add(t.signature)
  }
  const current=bank[target],anchor=current.hash
  function log(e,j){
    const key=keyOf(e,j)
    if(!negative.has(key))negative.set(key,[])
    const group=negative.get(key)
    group.push(e.options[j].f)
    return group
  }
  for(const g of bank)if(g!==current)for(const e of annotate(policy,g.events)){
    if(e.phase!==e.after)continue
    for(let j=0;j<e.options.length;j++)log(e,j)
  }
  let best,score=-Infinity
  const path=annotate(policy,current.events)
  for(const [index,e] of path.entries()){
    if(e.phase!==e.after)continue
    for(const [j,o] of e.options.entries()){
      const group=log(e,j)
      const signature=anchor+'/'+index+'/'+j
      if(j===e.choice||seen.has(signature))continue
      const role=e.role
      const attack=role==='strike',leader=!!o.f.lord
      // Prefer a credible earlier finish when improving a win. On a loss,
      // allow more changes in the opening and in production.
      const early=1-index/path.length
      const impact=attack&&leader? .78+(o.f.kill??0)*.035+(o.f.gain>=0? .14:0):
        ['capital','upgrade'].includes(role)? .77:role==='axis'? .57:attack? .27:.46
      const priority=.26*o.priority+.24*early+impact+
        (j===0? .25:0)+(current.win&&attack&&leader? .15:0)-
        .32*Math.sqrt(counts.get(role)??0)+.26*hashCode(signature)
      if(priority<=score)continue
      const tests=guard(o.f,group.slice(0,-1))
      if(!tests)continue
      const value=priority-.045*tests.length
      if(value>score){
        const rule={phase:e.phase,mode:e.mode,role,key:keyOf(e,j),tests}
        best={target,rule,index,j,signature}
        score=value
      }
    }
  }
  return best
}

export function schedule(policy,bank,history,step){
  // Work on the original winning trajectory every round. In parallel
  // repair a failure, then improve the slowest remaining wins.
  const selected=[],others=bank.map((g,i)=>({g,i,n:history.filter(t=>t.target===i).length})).slice(1)
  others.sort((a,b)=>Number(a.g.win)-Number(b.g.win)||a.n-b.n||b.g.rounds-a.g.rounds||a.i-b.i)
  for(const i of [0,...others.map(t=>t.i)]){
    const move=propose(policy,bank,history.filter(t=>t.target===i),i)
    if(move)selected.push({...move,step})
    if(selected.length===2)break
  }
  return selected
}
export function retain(policy,bank,move,g){
  const old=bank[move.target]
  assert.equal(old.combat,g.combat)
  const next={seed:policy.seed,rules:[...policy.rules,move.rule]}
  if(!dominates(g,old))return 'no-improvement'
  // A sibling might have been accepted in this round. Reject a merge if
  // any previous decision now differs, including on the new winning path.
  for(const [i,current] of bank.entries()){
    const path=i===move.target?g:current,state={phase:0}
    for(const e of path.events)if(apply(next,state,e)!==e.choice)return 'conflict'
  }
  policy.rules.push(move.rule)
  bank[move.target]=g
  return old.win?'refined':'rescued'
}
