import assert from 'node:assert/strict'
import {alternatives} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {value} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {width,expand,pick} from './mistvale-evolution-inlet-splice-timing-policy.mjs'
import {choose} from './mistvale-evolution-inlet-splice-learn.mjs'

export function constraints(rows){
  const out=[]
  for(const {c,r,samples} of rows){
    const saved=samples.filter(t=>t.delta>0).sort((a,b)=>a.offset-b.offset)[0]
    for(const e of r.events){
      const at=saved&&saved.offset===e.offset
      for(const k of alternatives(e)){
        const losing=samples.some(t=>t.offset===e.offset&&t.k===k&&t.delta<0)
        if(!losing&&(!saved||e.offset>saved.offset))continue
        const v=expand(c,e,k)
        if(at&&k===saved.k)out.push({kind:'accept',v})
        else if(at){
          const target=expand(c,e,saved.k)
          out.push({kind:'prefer',v:target.map((x,i)=>x-v[i])})
        }else out.push({kind:losing?'avoid':'defer',v})
      }
    }
  }
  return out
}
export function train(rows,base){
  assert.ok(base.weights.length===49&&base.weights.every(Number.isFinite))
  const examples=constraints(rows)
  const margin=base.margin,w=base.weights.concat(Array(width-49).fill(0))
  let best=w.slice(),loss=Infinity
  for(let pass=0;pass<96;pass++){
    let error=0
    for(const {kind,v} of examples){
      const sign=kind==='avoid'||kind==='defer'?-1:1
      const required=kind==='prefer'?0:margin
      const gap=.05-sign*(value(w,v)-required)
      if(gap<=0)continue
      error+=gap*gap
      const norm=value(v,v)
      if(norm===0)continue
      const rate=.95*sign*gap/norm
      for(let i=0;i<w.length;i++)w[i]+=rate*v[i]
    }
    if(error<loss){loss=error;best=w.slice()}
    if(error<1e-8)break
  }
  return {margin,weights:best.map(t=>Number(t.toFixed(8)))}
}
export function select(model,c,events){
  for(const e of events){
    const k=pick(model,c,e)
    if(k)return {offset:e.offset,k}
  }
  return null
}
export function study(rows,baseline,model){
  const count=()=>({seats:0,bypassed:0,known:0,unseenChoice:0,saved:0,lost:0})
  const old=count(),next=count(),examples=[]
  for(const {c,r,samples} of rows){
    const a=choose(baseline,c,r.events),b=select(model,c,r.events)
    const hit=p=>p&&samples.find(t=>t.offset===p.offset&&t.k===p.k)
    for(const [s,p] of [[old,a],[next,b]]){
      const q=hit(p)
      s.seats++
      if(!p)s.bypassed++
      else if(!q)s.unseenChoice++
      else {s.known++;s.saved+=+(q.delta===1);s.lost+=+(q.delta===-1)}
    }
    if(samples.some(t=>t.delta===1))examples.push({i:r.i,seat:r.seat,a,b,was:hit(a)?.delta===1,now:hit(b)?.delta===1})
  }
  return {old,next,examples}
}
