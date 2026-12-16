// Learn which counterfactuals deserve simulator time. This second model
// exists only in training. It can use the completed parent game's outcome;
// NONE of these hindsight features are exported to the playing policy.
import {rng} from './mistvale-v138-maps.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import assert from 'node:assert/strict'

const outcome=t=>t.best<0?t.root:t.trials[t.best].after
const round=x=>Math.round(x*1e6)/1e6
function context(parent,round,kind,a,b){
  return {['kind_'+kind]:1,['try_'+a.name]:1,['drop_'+b.name]:1,
    win:+parent.win,timeout:+parent.timeout,remaining:parent.rounds-round,round,
    fraction:round/Math.max(1,parent.rounds),oldValue:b.x.parentValue,newValue:a.x.parentValue,
    gap:a.x.parentValue-b.x.parentValue,score:parent.score,
    ...Object.fromEntries(Object.entries(a.x).map(([k,v])=>['a'+k,v])),
    ...Object.fromEntries(Object.entries(b.x).map(([k,v])=>['b'+k,v]))}
}
export function observations(rows){
  return rows.flatMap(t=>t.trials.map(r=>{
    const prev=r.parent<0?t.root:t.trials[r.parent].after
    const x=context(prev,r.round,r.kind,r.a,r.b)
    const y=.55*(+r.after.win-+prev.win)+.25*Math.max(-1,Math.min(1,r.gain/.6))+
      .2*Math.max(-1,Math.min(1,r.gain/.05))
    return {seed:t.config.seed,x,y:round(y)}
  }))
}
export function evolve(stage,archive,parent){
  const data=archive.flat()
  if(!data.length)return null
  const random=rng(['searcher',stage])
  const maps=[...new Set(data.map(r=>r.seed))]
  const keys=[...new Set(data.flatMap(r=>Object.keys(r.x)))].sort()
  const important=keys.filter(k=>k.startsWith('try_')||k.startsWith('kind_')||
    ['win','timeout','gap','fraction','remaining','score','newValue','oldValue'].includes(k))
  function grow(rows,level){
    const n=rows.length,total=rows.reduce((a,r)=>a+r.y,0)
    if(n<20||level>=5)return round(total/(n+10))
    let best=0,cut
    for(let j=0;j<32;j++){
      const k=random.pick(j<16?important:keys),v=random.pick(rows).x[k]??0
      let m=0,left=0
      for(const r of rows)if((r.x[k]??0)<=v){m++;left+=r.y}
      if(m<8||n-m<8)continue
      const gain=(left-total*m/n)**2*n/(m*(n-m))
      if(gain>best){cut=[k,v];best=gain}
    }
    if(!cut)return round(total/(n+10))
    const [k,v]=cut,L=[],R=[]
    for(const r of rows)((r.x[k]??0)<=v?L:R).push(r)
    return [k,v,grow(L,level+1),grow(R,level+1)]
  }
  // Each challenger mutates its parent's exploration and uncertainty
  // bonuses. Failed versions still contribute observed branch outcomes.
  const mutate=(p,min,max)=>round(Math.min(max,Math.max(min,p+(random.u()-.5)*(max-min))))
  const explore=mutate(parent?.explore??.25,.12,.45)
  const curiosity=mutate(parent?.curiosity??.35,.05,1)
  const trees=Array.from({length:32},()=>{
    const bag=new Set(maps.filter(()=>random.u()<.8))
    return grow(data.filter(t=>bag.has(t.seed)),0)
  })
  return {stage,explore,curiosity,trees,samples:data.length}
}
function expected(x,model){
  let sum=0,square=0
  for(let t of model.trees){
    while(Array.isArray(t))t=(x[t[0]]??0)<=t[1]?t[2]:t[3]
    sum+=t;square+=t*t
  }
  const n=model.trees.length,mean=sum/n
  return mean+model.curiosity*Math.sqrt(Math.max(0,square/n-mean*mean))
}
export function explore(best,tried,random,model){
  if(!model||random.u()<model.explore)return
  let top=-Infinity,pick
  for(const [at,node] of best.nodes.entries()){
    const {kind,selected,options,prefix}=node,key=prefix+'/'+kind
    for(const [choice,a] of options.entries()){
      if(choice===selected||tried.has(key+'/'+choice))continue
      const x=context(best.outcome,node.round,kind,a,options[selected])
      const value=expected(x,model)+random.u()*.005
      if(value>top){top=value;pick={at,choice,key,kind}}
    }
  }
  return pick
}
export function contest(rows,budget){
  const pairs=[]
  for(const t of rows)if(t.probe){
    const b=t.probe
    assert.equal(t.root.hash,b.root.hash)
    assert.equal(t.terrain,b.terrain)
    assert.equal(t.seat,b.seat)
    assert.ok(t.trials.length<=budget&&b.trials.length<=budget)
    pairs.push({seed:t.config.seed,seat:t.seat,base:outcome(t),candidate:outcome(b)})
  }
  return pairs.length?evaluate(pairs):null
}
