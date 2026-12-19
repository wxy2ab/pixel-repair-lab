// Train on the actual value of *which execution goes first* under a
// shared prefix. All features about the archived original are offline only.
import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {inputs,normalize,candidates} from './mistvale-evolution-inlet-ford-policy.mjs'
import {attempt,tape} from './mistvale-evolution-inlet-ford-cost.mjs'

export function sequences(x){
  const q=candidates(x)
  return q.flatMap(a=>q.filter(b=>a!==b).map(b=>[a,b,...q.filter(k=>k!==a&&k!==b)]))
}
function context(t,keys){
  const b=t.results.base
  return inputs(t.x,t.z,keys).concat(+b.win,+b.timeout,b.actions,b.rounds,b.losses,
    t.offset/b.actions,t.offset/Math.max(1,t.x.round),b.actions/Math.max(1,b.rounds),
    Math.log((b.actions+1)/(1+b.actions-t.offset)))
}
const mean=(rs,f)=>rs.reduce((s,t)=>s+f(t),0)/rs.length
const name=q=>q.join('/')
export function targets(t){
  const rs=sequences(t.x),b=t.results.base
  if(!rs.length)return {}
  const values=rs.map(q=>{
    const res=attempt(b,t.offset,q,tape(t),{refine:true})
    return Number(!!res.hit)+.08*Number(res.log[0].status==='hit')+.08*Math.max(0,res.best.length-1)
  })
  const center=mean(values,x=>x)
  return Object.fromEntries(rs.map((q,j)=>[name(q),values[j]-center]))
}
export function trainRank(rows,keys){
  const records=rows.filter(t=>t.x).map(t=>({v:context(t,keys),w:3/t.players,y:targets(t),group:candidates(t.x).length}))
  const result={}
  for(const [k,rs] of Map.groupBy(records,r=>r.group)){
    const center=rs[0].v.map((_,j)=>mean(rs,t=>t.v[j]))
    const scale=center.map((m,j)=>1/Math.max(.01,Math.sqrt(mean(rs,t=>(t.v[j]-m)**2))))
    for(const t of rs)t.v=normalize(t.v,center,scale)
    const codes=Object.keys(rs[0].y)
    assert.ok(rs.every(t=>Object.keys(t.y).join(',')===codes.join(',')))
    const weights=ridge(rs,8*center.length,t=>codes.map(c=>t.y[c]))
    result[k]={center,scale,codes,weights}
  }
  return {keys,result}
}
export function predictRank(model,t,hint){
  if(!t.x)return []
  const {center,scale,codes,weights}=model.result[candidates(t.x).length]
  const v=normalize(context(t,model.keys),center,scale)
  const choices=codes.map((code,j)=>{
    const q=code.split('/')
    const value=v.reduce((s,a,k)=>s+a*weights[j][k],0)
    const score=value+Number(q[0]===hint)*.015
    return {q,score}
  })
  return choices.sort((a,b)=>b.score-a.score)[0].q
}
