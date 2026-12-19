// The optimizer sees a finished starting game and one paid experiment.
// It cannot read any other result on the target seat until evaluation.
import assert from 'node:assert/strict'
import {remaining} from './mistvale-evolution-inlet-grid-fit.mjs'
const recruits=new Set(['guild','line'])
export function pattern(group,a){
  if(group.includes('/limited/'))return recruits.has(a)?'enlist':'invest'
  if(group.startsWith('eliminate/open/'))return ['raid','needle'].includes(a)?'rush':'delay'
  if(group.endsWith('/2'))return ['rapid','rider','band','short'].includes(a)?'burst':'guard'
  return ['stores','reserve','early'].includes(a)?'prepare':'after'
}
export function fit(history,index){
  assert.ok(history.every(t=>t.index<index))
  // Retain counterfactual pairs on ALL older seats. In particular, don't
  // condition on whether our old policy happened to pick the same trial.
  return {index,cases:history.map(t=>({
    index:t.index,i:t.i,group:t.group,gate:t.gate,city:t.city,rich:t.rich,
    won:Object.fromEntries(Object.entries(t.outcomes).map(([k,r])=>[k,r.win]))
  }))}
}
const sum=xs=>xs.reduce((p,x)=>p+x,0)
function compare(data,q,other,scope){
  const {group:g,active,first,second,city,rich,gate}=q
  const local=scope==='local',limited=g.includes('/limited/')
  const days=new Map(),maps=new Map()
  let n=0,more=0,less=0
  for(const t of data){
    const {won:y}=t
    if(y[active]!==false||y[first]!==false||!(other in y)||!(second in y))continue
    if(limited?!t.group.includes('/limited/'):g!==t.group)continue
    if(g.startsWith('leaders/open/')&&gate!==t.gate)continue
    if(local&&t.city!==city)continue
    const weight=(g===t.group?1:g.split('/')[0]===t.group.split('/')[0]?.52:.25)*(t.rich===rich?1:.8)
    const lift=Number(y[other])-Number(y[second])
    n+=weight
    if(lift>0)more++
    if(lift<0)less++
    days.set(t.index,(days.get(t.index)??0)+weight*lift)
    maps.set(t.i,(maps.get(t.i)??0)+weight*lift)
  }
  const gain=sum([...maps.values()])
  const noise=Math.sqrt(sum([...maps.values()].map(v=>v*v)))
  const positive=[...days.values()].filter(t=>t>0).length
  const ok=days.size>=3&&positive>=2&&gain>.65*noise&&more>less
  return {other,scope,n,gain,noise,positive,days:days.size,more,less,ok,score:(gain-.65*noise)/(n+8)}
}
export function alternatives(model,q,base,firstResult){
  const {index,group,active,gate,first,second}=q
  assert.equal(index,model.index)
  const possible=remaining(group,active,gate)
  assert.ok(first!==second&&possible.includes(first)&&possible.includes(second))
  const fallback={fixed:second,learned:second,wide:second,notes:[]}
  if(base.win||firstResult.win)return fallback
  const fixed=group.includes('/limited/')&&recruits.has(first)&&recruits.has(second)
    &&possible.includes('caravan')?'caravan':second
  const notes=[]
  for(const a of possible)if(a!==first&&a!==second){
    const general=compare(model.cases,q,a,'pooled')
    const local=compare(model.cases,q,a,'local')
    notes.push(general,local)
  }
  const order=notes.filter(t=>t.ok).sort((a,b)=>b.score-a.score)
  const same=pattern(group,first)===pattern(group,second)
  const cross=order.find(t=>pattern(group,first)!==pattern(group,t.other))
  // Primary treatment changes a repeated family only when an alternative
  // beats its paid comparator on prior failures across independent batches.
  const learned=same&&cross?cross.other:second
  return {fixed,learned,wide:order[0]?.other??second,notes}
}
