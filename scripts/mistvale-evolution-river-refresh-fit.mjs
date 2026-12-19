// Train a refinement of an existing one-edit player. A refused option
// does not consume strategyLimit. Its NEXT accepted menu is the label key.
import assert from 'node:assert/strict'
import {M} from './mistvale-v13-auto-search.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {validateCandidate} from './mistvale-evolution-river-repair.mjs'
import {signature,structure} from './mistvale-evolution-river-distinct.mjs'

const fields=['slot','cash','army','local','shooters','foes','pressure']
const round=n=>Math.round(1e7*n)/1e7
export function refine(parent,{field,cut,low},stage){
  validateCandidate(parent)
  assert.ok(!parent.strategyTurns)
  assert.ok(fields.includes(field)&&Number.isFinite(cut)&&typeof low==='boolean')
  const head=parent.heads.strategy
  assert.ok(head.margin>=0)
  const trees=head.trees.map(t=>['a'+field,cut,low?t:0,low?0:t])
  return validateCandidate({schema:1,stage,heads:{strategy:{trees,margin:head.margin}},strategyLimit:1})
}
export function first(nodes,weights){
  for(const [ordinal,t] of nodes.entries()){
    const choice=M.v13AutoPick('strategy',t.options,weights)
    if(choice)return {ordinal,choice,offset:t.offset,round:t.round,prefix:t.prefix}
  }
  return null
}
export function classify(parent,proposal){
  if(!parent){assert.equal(proposal,null);return 'quiet'}
  if(!proposal)return 'declined'
  if(proposal.ordinal===parent.ordinal){
    assert.deepEqual(proposal,parent)
    return 'same'
  }
  assert.ok(proposal.ordinal>parent.ordinal&&proposal.offset>parent.offset)
  return 'deferred'
}
export const token=(t,c)=>[t.stage,t.i,c.ordinal,c.offset,c.choice,c.prefix].join('/')
export function behavior(rows,weights){
  return digest(rows.map(r=>first(r.nodes,weights)))
}
function pure(p){
  const s=structure(p)
  return s.strategyLimit===1&&s.heads.strategy&&Object.keys(s.heads).length===1&&Object.keys(s).length===2
}
export function rank(rows,parent,history,labels,stage){
  assert.ok(rows.length)
  const triggers=rows.filter(t=>t.parent)
  const last=new Set(history.map(signature))
  const prior=new Set([behavior(rows,{})])
  for(const p of history)if(pure(p))prior.add(behavior(rows,p))
  const covered=new Set(prior)
  let tried=0,structural=0,repeated=0,sparse=0
  const candidates=[]
  for(const field of fields){
    const a=triggers.map(t=>t.nodes[t.parent.ordinal].options[0].x[field]).sort((x,y)=>x-y)
    assert.ok(a.length&&a.every(Number.isFinite))
    const thresholds=[0,...[.25,.5,.75].map(f=>a[Math.floor(a.length*f)])]
    for(const cut of new Set(thresholds))for(const low of [true,false]){
      tried++
      const rule={field,cut,low},weights=refine(parent,rule,stage),id=signature(weights)
      if(last.has(id)){structural++;continue}
      const seq=rows.map(t=>first(t.nodes,weights)),key=digest(seq)
      if(covered.has(key)){repeated++;continue}
      covered.add(key)
      const stats=new Map(),unseen=[]
      for(const [j,t] of rows.entries()){
        if(!stats.has(t.stage))stats.set(t.stage,{stage:t.stage,triggers:0,original:0,same:0,
          deferred:0,unknown:0,known:0,gained:0,lost:0,gain:0})
        const g=stats.get(t.stage)
        if(t.parent)g.original++
        const c=seq[j],state=classify(t.parent,c)
        if(!c)continue
        g[state]++
        g.triggers++
        const code=token(t,c),label=labels.get(code)
        if(!label){
          assert.equal(state,'deferred')
          unseen.push(code)
          g.unknown++
          continue
        }
        g.known++
        g.gained+=+(label.swing===1)
        g.lost+=+(label.swing===-1)
        g.gain+=label.gain
      }
      const groups=[...stats.values()]
      if(groups.some(t=>t.same<15||t.original-t.same<12)){sparse++;continue}
      // Unverified later changes pay an exploration cost. They are never
      // silently assigned a draw, or replaced by the original intervention.
      for(const t of groups){
        t.gain=round(t.gain)
        t.score=round(t.gained-1.4*t.lost+.1*t.gain-.05*t.unknown)
      }
      const scores=groups.map(g=>g.score)
      const merit=round(Math.min(...scores)+scores.reduce((v,w)=>v+w,0)/scores.length)
      candidates.push({rule,id,key,merit,groups,unseen})
    }
  }
  candidates.sort((a,b)=>b.merit-a.merit)
  return {tried,structural,repeated,sparse,candidates}
}
export function summarize(rows){
  const sums={}
  for(const arm of ['original','previous','veto','actual']){
    const gained=rows.filter(t=>t[arm].win&&!t.original.win).length
    const lost=rows.filter(t=>!t[arm].win&&t.original.win).length
    sums[arm]={wins:rows.filter(t=>t[arm].win).length,gained,lost,net:gained-lost,
      timeout:rows.filter(t=>t[arm].timeout).length}
  }
  const n=fn=>rows.filter(fn).length
  return {maps:rows.length,...sums,
    route:Object.fromEntries(['quiet','declined','same','deferred'].map(k=>[k,n(t=>t.route===k)])),
    vsPrevious:{gained:n(t=>t.actual.win&&!t.previous.win),lost:n(t=>!t.actual.win&&t.previous.win)},
    vsVeto:{gained:n(t=>t.actual.win&&!t.veto.win),lost:n(t=>!t.actual.win&&t.veto.win),
      changes:n(t=>t.actual.hash!==t.veto.hash)}}
}
