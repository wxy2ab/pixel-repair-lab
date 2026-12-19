// The public student learns signed change of winner. A search probe may
// fail for free, but that same move in a live game would lose the parent.
import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {value} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {alternatives} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {vector,width,pick} from './mistvale-evolution-inlet-splice-student.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
export function sample(c,r,edit,y){
  const e=r.events.find(t=>t.offset===edit.offset)
  assert.ok(e&&alternatives(e).includes(edit.k))
  const v=vector(c,e,edit.k)
  const delta=+y.win-(+r.b.win)
  const change=+improves(r.b,y)-(+improves(y,r.b))
  return {offset:edit.offset,k:edit.k,v,delta,target:delta||.12*change,w:3/c.sides}
}
export function choose(model,c,events){
  for(const e of events){
    const k=pick(model,c,e)
    if(k)return {k,offset:e.offset}
  }
  return null
}
export function fit(data){
  const rows=[],constraints=[],margin=.16
  for(const {c,r,samples} of data){
    if(!samples.length)continue
    const weight=1/Math.sqrt(samples.length)
    for(const t of samples){
      assert.ok(t.v.length===width&&t.v.every(Number.isFinite))
      rows.push({...t,w:t.w*weight*(t.delta?2:1)})
      if(t.delta<0)constraints.push({v:t.v,desired:false})
    }
    const saved=samples.filter(t=>t.delta>0).sort((a,b)=>a.offset-b.offset)[0]
    if(!saved)continue
    // An earlier intervention would invalidate the winning prefix.
    // Bypass it, without pretending it was tried or that it would lose.
    for(const e of r.events){
      if(e.offset>=saved.offset)break
      for(const k of alternatives(e))constraints.push({v:vector(c,e,k),desired:false})
    }
    constraints.push({v:saved.v,desired:true})
  }
  const w=rows.length?ridge(rows,16,t=>[t.target])[0]:Array(width).fill(0)
  // Bounded margin updates keep features in the live model, never rows.
  let best=w.slice(),error=Infinity
  for(let epoch=0;epoch<40;epoch++){
    for(const {v,desired} of constraints){
      const sign=desired?1:-1,gap=.04-sign*(value(w,v)-margin)
      if(gap>0){
        const rate=.8*sign*gap/value(v,v)
        for(let j=0;j<width;j++)w[j]+=rate*v[j]
      }
    }
    const loss=constraints.reduce((n,{v,desired})=>
      n+Math.max(0,.04-(desired?1:-1)*(value(w,v)-margin))**2,0)
    if(loss<error){error=loss;best=w.slice()}
    if(loss<1e-9)break
  }
  assert.ok(best.every(Number.isFinite))
  return {weights:best.map(t=>Number(t.toFixed(8))),margin}
}
