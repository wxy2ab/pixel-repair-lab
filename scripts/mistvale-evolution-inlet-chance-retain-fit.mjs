// Keep only improvements demonstrated by a single, completed intervention.
// Counterfactuals not played to the end are never negative examples.
// An earlier trigger breaks an approved prefix; a simultaneous competing
// target requires a pairwise constraint rather than a higher threshold.
import assert from 'node:assert/strict'
import {alternatives} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {choose} from './mistvale-evolution-inlet-splice-learn.mjs'
import {expand,width} from './mistvale-evolution-inlet-splice-timing-policy.mjs'
import {select} from './mistvale-evolution-inlet-splice-timing-learn.mjs'

const tag=p=>p?p.offset+'/'+p.k:null
export const lookup=(samples,p)=>p?samples.find(t=>tag(p)===tag(t)):null
function confirmed(x,won){
  return !!x&&(won?x.delta===0&&x.target>0:x.delta===1&&x.target>0)
}
export function target(samples,won,old,legacy){
  for(const [kind,p] of [['old',old],['legacy',legacy]]){
    const x=lookup(samples,p)
    if(confirmed(x,won))return {kind,p}
  }
  const t=samples.filter(x=>confirmed(x,won)).sort((a,b)=>a.offset-b.offset)[0]
  return t?{kind:won?'polish':'rescue',p:{offset:t.offset,k:t.k}}:null
}
function example({c,r,samples},old,legacy){
  const preferred=target(samples,r.b.win,choose(old,c,r.events),choose(legacy,c,r.events))
  const options=r.events.flatMap(e=>alternatives(e).map(k=>{
    const p={offset:e.offset,k},sample=lookup(samples,p)
    return {...p,v:expand(c,e,k),lost:sample?.delta===-1,worse:sample?.target<0}
  }))
  assert.equal(new Set(samples.map(tag)).size,samples.length)
  if(preferred)assert.ok(lookup(options,preferred.p))
  return {options,preferred}
}
export function rules(options,p,margin,avoidWorse){
  const target=lookup(options,p),out=[]
  assert.ok(!p||target&&!target.worse)
  for(const t of options){
    if(t===target)out.push({kind:'keep',v:t.v,min:margin})
    else{
      if(target&&t.offset===target.offset)
        out.push({kind:'prefer',v:target.v.map((n,j)=>n-t.v[j]),min:0})
      if(t.lost||avoidWorse&&t.worse||target&&t.offset<target.offset)
        out.push({kind:t.lost||avoidWorse&&t.worse?'avoid':'defer',v:t.v.map(n=>-n),min:-margin})
    }
  }
  return out
}
function dot(a,b){
  let n=0
  for(let i=0;i<a.length;i++)n+=a[i]*b[i]
  return n
}
// Dual coordinate projection onto linear half-spaces. Revisit constraints
// after every sweep, including ones that used to pass. Reject unresolved
// conflicts rather than exporting a student that lost an old improvement.
export function project(initial,rows,{gap=.035,passes=640}={}){
  const constraints=rows.map(({v,min})=>{
    assert.ok(v.length===initial.length&&v.every(Number.isFinite)&&Number.isFinite(min))
    return {v,min,n:dot(v,v),dual:0}
  })
  const w=initial.slice()
  if(constraints.some(t=>!t.n&&t.min+gap>0))return null
  for(let pass=1;pass<=passes;pass++){
    for(const t of constraints){
      if(!t.n)continue
      const step=Math.max(-t.dual,(t.min+gap-dot(w,t.v))/t.n)
      if(!step)continue
      t.dual+=step
      for(let j=0;j<w.length;j++)w[j]+=step*t.v[j]
    }
    if(pass%8&&pass!==passes)continue
    const weights=w.map(n=>+n.toFixed(9))
    const slack=constraints.reduce((n,t)=>Math.min(n,dot(weights,t.v)-t.min),gap)
    if(slack>=gap*.8)return {weights,pass,slack}
  }
  return null
}
export function retain(data,old,legacy){
  const memory=data.map(t=>example(t,old,legacy))
  const initial=old.weights.concat(Array(width-old.weights.length).fill(0)),margin=old.margin
  const stages=['old','legacy','rescue','polish'],log=[]
  for(const [length,avoid] of [[4,true],[4,false],[3,false],[2,false],[1,false]]){
    const allowed=stages.slice(0,length)
    const targets=memory.map(t=>allowed.includes(t.preferred?.kind)?t.preferred.p:null)
    const constraints=memory.flatMap((t,i)=>rules(t.options,targets[i],margin,avoid))
    const projected=project(initial,constraints)
    const counts=Object.fromEntries([...Map.groupBy(constraints,t=>t.kind)].map(([k,v])=>[k,v.length]))
    log.push({allowed,avoid,counts,pass:projected?.pass??null,slack:projected?.slack??null})
    if(!projected)continue
    const model={margin,weights:projected.weights}
    for(const [i,{c,r,samples}] of data.entries()){
      const selected=select(model,c,r.events),t=lookup(samples,selected)
      if(targets[i])assert.deepEqual(selected,targets[i])
      assert.ok(t?.delta!==-1&&!(avoid&&t?.target<0))
    }
    return {model,log,targets:memory.map(t=>t.preferred)}
  }
  // Keeping the old decision rule is always possible even if the
  // newly requested margins conflict with one another.
  return {model:{margin,weights:initial},log,targets:memory.map(t=>t.preferred),fallback:true}
}
