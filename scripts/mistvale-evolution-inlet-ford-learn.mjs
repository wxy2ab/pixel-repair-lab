// Honest trees: all seats of each map are either on the splitting
// side or the leaf-estimation side, never both. Targets are paired.
import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {arms} from './mistvale-evolution-inlet-contact-policy.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {action,options,candidates,inputs,normalize,rate} from './mistvale-evolution-inlet-ford-policy.mjs'

export const kinds=['old','hold','move']
export const common={mix:.65,margin:.01,care:.12}
const trim=x=>+x.toFixed(7)
const sum=(xs,fn)=>xs.reduce((n,t)=>n+fn(t),0)
function trees(samples,seed,num){
  const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const maps=Array.from(Map.groupBy(samples,t=>t.i).values())
  const m=samples[0].v.length
  function totals(xs){
    let s=0,z=0
    for(const t of xs){s+=t.w;z+=t.w*(t.y[0]-.22*t.y[2]+.1*t.y[3])}
    return [s,z]
  }
  function node(a,b,depth,prior){
    const weight=sum(b,t=>t.w),amount=depth===0?0:12
    const y=prior.map((q,j)=>trim((sum(b,t=>t.w*t.y[j])+amount*q)/(weight+amount)))
    if(depth>=4||a.length<28||b.length<10)return {y}
    let best=null,top=0
    const [w,r]=totals(a)
    for(let j=0;j<18;j++){
      const k=1+Math.floor(next()*(m-1))
      const sample=()=>a[Math.floor(next()*a.length)].v[k]
      const split=trim((sample()+sample())/2)
      const left=a.filter(t=>t.v[k]<split)
      if(left.length<10||a.length-left.length<10)continue
      const [u,v]=totals(left)
      const gain=v*v/u+(r-v)**2/(w-u)-r*r/w
      if(gain>top){
        const est=b.filter(t=>t.v[k]<split)
        if(est.length<4||b.length-est.length<4)continue
        top=gain;best={k,split,left,est}
      }
    }
    if(!best)return {y}
    const {k,split,left,est}=best
    return {k,split,left:node(left,est,depth+1,y),
      right:node(a.filter(t=>t.v[k]>=split),b.filter(t=>t.v[k]>=split),depth+1,y)}
  }
  return Array.from({length:num},()=>{
    const shuffled=maps.slice()
    for(let j=shuffled.length-1;j>0;j--){
      const k=Math.floor(next()*(j+1))
      ;[shuffled[j],shuffled[k]]=[shuffled[k],shuffled[j]]
    }
    const n=Math.floor(shuffled.length*.55)
    return node(shuffled.slice(0,n).flat(),shuffled.slice(n).flat(),0,samples[0].y.map(()=>0))
  })
}
export function layout(rows,kind){
  assert.ok(kinds.includes(kind))
  const all=Object.keys(rows.find(t=>t.z).z).sort()
  return kind==='old'?[]:kind==='hold'?all.filter(k=>k.startsWith('hold_')):all
}
function label(t,k){
  const b=t.results.base,y=t.results[k]
  return [+y.win-Number(b.win),+(b.win&&!y.win),+y.timeout-Number(b.timeout),+strict(b,y),
    +(y.hash!==b.hash),Math.min(2,y.actions/b.actions)]
}
export function fit(rows,kind){
  const keys=layout(rows,kind),models={}
  for(const [j,k] of arms.entries()){
    const samples=rows.filter(t=>candidates(t.x).includes(k)).map(t=>({
      i:t.i,v:inputs(t.x,t.z,keys),y:label(t,k),w:3/t.players
    }))
    assert.ok(samples.length>=28)
    const mean=samples[0].v.map((_,j)=>trim(sum(samples,t=>t.v[j])/samples.length))
    const scale=mean.map((m,j)=>{
      const variance=sum(samples,t=>(t.v[j]-m)**2)/samples.length
      return variance<1e-8?0:trim(1/Math.sqrt(variance))
    })
    for(const t of samples)t.v=normalize(t.v,mean,scale)
    const w=ridge(samples,6*mean.length,t=>t.y)
    models[k]={keys,mean,scale,w,trees:trees(samples,352777+1009*j,64)}
  }
  return {kind,models,rule:common}
}
export function tune(model,cal){
  const forecasts=cal.map(t=>options(model,t.x,t.z)),grid=[]
  for(const mix of [0,.65,1])for(const margin of [0,.01,.035,.065])for(const care of [0,.12,.32]){
    const rule={mix,margin,care}
    let score=0,saved=0,lost=0,changed=0,late=0
    const net=new Map()
    for(const [j,t] of cal.entries()){
      const b=t.results.base,y=t.results[action(forecasts[j],rule)]
      const win=+y.win-Number(b.win),cost=+y.timeout-Number(b.timeout)
      score+=win-.25*cost-.1*Number(win<0)
      net.set(t.i,(net.get(t.i)??0)+win)
      saved+=+(win>0);lost+=+(win<0);late+=cost;changed+=+(b.hash!==y.hash)
    }
    const lower=score-.65*Math.sqrt(sum([...net.values()],a=>a*a))
    grid.push({rule,saved,lost,late,changed,score:trim(score),lower:trim(lower)})
  }
  grid.sort((a,b)=>b.lower-a.lower||a.lost-b.lost||a.changed-b.changed)
  return grid
}
// Predict the utility of trying each complete execution first, including
// a second different plan only if the remaining command budget allows it.
// A reference terminal can enter this offline head only.
function features(t,keys){
  const b=t.results.base
  return inputs(t.x,t.z,keys).concat(+b.win,+b.timeout,b.rounds,b.actions,b.losses,
    b.actions/Math.max(1,b.rounds),+(b.rounds<18),+(b.losses<4))
}
export function pairs(x){
  const arr=candidates(x)
  return arr.flatMap(a=>arr.filter(b=>a!==b).map(b=>[a,b]))
}
export function charge(b,order,available){
  const cap=2*b.actions,log=[]
  let hit=null,spent=0
  for(const a of order){
    if(spent>=cap||hit)break
    assert.ok(!log.some(t=>t.a===a))
    const {paid,y}=available(a,cap-spent)
    assert.ok(Number.isInteger(paid)&&paid>0&&paid<=cap-spent)
    if(y)assert.equal(paid,y.actions)
    else assert.equal(paid,cap-spent)
    spent+=paid
    if(y&&strict(b,y))hit=a
    log.push({a,paid,status:!y?'cap':hit?'hit':'miss'})
  }
  return {spent,hit,log}
}
export function playback(t){
  return (a,n)=>{
    const y=t.results[a]
    return y.actions>n?{paid:n}:{paid:y.actions,y}
  }
}
export function ranker(rows,kind){
  const keys=layout(rows,kind),heads={}
  for(const a of arms)for(const b of arms){
    if(a===b)continue
    const samples=[]
    for(const t of rows){
      const keysNow=candidates(t.x)
      if(!keysNow.includes(a)||!keysNow.includes(b))continue
      const base=t.results.base
      const r=charge(base,[a,b],playback(t))
      const first=r.log[0].status==='hit'
      samples.push({v:features(t,keys),w:3/t.players,y:[+first,+!!r.hit,r.spent/base.actions]})
    }
    const m=samples[0].v.map((_,j)=>sum(samples,t=>t.v[j])/samples.length)
    const scale=m.map((q,j)=>1/Math.max(.01,Math.sqrt(sum(samples,t=>(t.v[j]-q)**2)/samples.length)))
    for(const t of samples)t.v=normalize(t.v,m,scale)
    heads[a+'/'+b]={m,scale,w:ridge(samples,5*m.length,t=>t.y)}
  }
  return {keys,heads}
}
export function order(state,t,pred){
  if(!t.x)return []
  const {x,z}=t,raw=features(t,state.keys)
  const ranked=pairs(x).map(([a,b])=>{
    const {m,scale,w}=state.heads[a+'/'+b]
    const v=normalize(raw,m,scale)
    const [first,hit,spent]=w.map(ws=>ws.reduce((s,q,j)=>s+v[j]*q,0))
    const hint=pred?rate(pred[a],common.mix)[3]:0
    return {a,b,score:hit+.6*first-.04*spent+.3*hint}
  })
  ranked.sort((a,b)=>b.score-a.score)
  const {a,b}=ranked[0]
  return [a,b,...candidates(x).filter(k=>k!==a&&k!==b)]
}
