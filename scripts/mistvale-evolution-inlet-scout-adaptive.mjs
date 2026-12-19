import {force} from './mistvale-evolution-inlet-scout-live.mjs'
import {tactics} from './mistvale-evolution-inlet-scout-burst.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {gain} from './mistvale-evolution-inlet-scout-learn.mjs'

export function features(c,w,k){
  const {q}=w.choices[k],[a,b]=q.shots
  const f=q.repeat??a
  const x=[1,+(c.sides===2),+(c.sides===3),+(c.sides===4),+(c.mode==='city'),
    +(c.victory==='leaders'),+(c.fog==='off'),+(c.fog==='all'),(c.townLimits?.actions??0)/4,
    w.round/18,w.foes/3,w.near/3,w.hp/60,+!!b,+!!q.repeat,+q.stalled,
    q.cost/Math.max(1,q.cash),q.refills/3,q.orders/15,force(q),
    f.kill,f.loss,f.fraction,a.counter,a.distance/3,a.defense/60,
    +(a.gear==='prism'),+!!a.tonic,+a.trained,+(k==='pursuit'),+(w.best>1)]
  if(!x.every(Number.isFinite))throw Error('Non-finite contact feature')
  return x.map(t=>+Math.max(-2,Math.min(2,t)).toFixed(5))
}
const dot=(x,w)=>w?x.reduce((s,v,i)=>s+v*w[i],0):0
export function fit(rows){
  const sample=rows.flatMap(r=>r.tests.map(t=>({v:t.v,w:3/(r.n*r.tests.length),y:t.y,b:r.b})))
  if(!sample.length)return {}
  const [live]=ridge(sample,24,({b,y})=>[gain(y,b)])
  const search=[false,true].map(f=>{
    const data=sample.filter(t=>t.b.win===f)
    if(!data.length)return null
    return ridge(data,14,({b,y})=>[+improves(b,y),Math.min(3,y.actions/b.actions)])
  })
  return {live,search}
}
export function select(model,c,w){
  let name='base',best=0
  for(const k of tactics)if(w?.choices[k]){
    const x=features(c,w,k),q=dot(x,model.live)+.17*(w.choices[k].value-.60)
    if(q>best){name=k;best=q}
  }
  return name
}
export function rank(model,c,w,won){
  const weights=model.search?.[+won]
  const score=k=>{
    const x=features(c,w,k)
    return (.1*w.choices[k].value+dot(x,weights?.[0]))/(1+Math.max(0,dot(x,weights?.[1])))
  }
  return tactics.filter(k=>w?.choices[k]).sort((a,b)=>score(b)-score(a))
}
export function summary(rows){
  const data={maps:new Set(rows.map(t=>t.i)).size,seats:rows.length,opportunities:0,attempts:0,
    base:0,live:0,won:0,lost:0,changes:0,saved:0,improved:0,first:0,fixed:0,actions:0}
  for(const {tests,b,chosen} of rows){
    const y=chosen==='base'?b:tests.find(t=>t.k===chosen).y
    data.opportunities+=+(tests.length>0);data.attempts+=tests.length
    data.base+=+b.win;data.live+=+y.win;data.changes+=+(b.hash!==y.hash)
    data.won+=+(!b.win&&y.win);data.lost+=+(b.win&&!y.win)
    for(const t of tests)data.actions+=t.y.actions
    if(tests.some(t=>improves(b,t.y)))data[b.win?'improved':'saved']++
    if(tests.length){
      data.first+=+improves(b,tests[0].y)
      data.fixed+=+improves(b,(tests.find(t=>t.k==='volley')??tests[0]).y)
    }
  }
  return data
}
