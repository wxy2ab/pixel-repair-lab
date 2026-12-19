// Live inputs are confined to the current public proposal. Search can
// use the completed incumbent and the result of its first actual retry.
import {observe} from './mistvale-evolution-pivot-learn.mjs'
const clamp=x=>Math.min(1,Math.max(-1,x))
export const liveArms=['team','solo']
export const pool=['team','solo','wait','hunt','pass']
export function features(p,t,n){
  if(!t||!p)return null
  const a=t.line[0],b=p.hunt,first=p.base[0],line=t.line
  const distinct=new Set(line.map(e=>e.target)).size
  const x=[1,n-3,+(n===4),+(n===2),(t.round-13)/8,(t.hp-26)/20,
    +(p.unit.type==='leader'),p.unit.reach/4,(t.initial-20)/25,
    (t.risk-t.initial)/24,t.other/10,(t.shooters-2)/3,(t.targets-2)/3,
    (t.choices-t.cells)/4,t.line.length-2,distinct-1,(t.score-30)/45,
    (t.score-(t.alternative??t.score))/15,(a.gain-15)/18,a.kill,a.loss*3,
    +(a.id!==t.greedy.id||a.target!==t.greedy.target),+(a.target===first.id),
    +(a.id===b?.id&&a.target===b.attack.target),+(!!a.move),
    +line.some(k=>k.guard),first.kill,+(!!p.cover),+(b?.benefit>0),
    new Set(p.base.map(q=>q.side)).size-1,
    +t.branches.some(q=>q.next!==t.branches[0].next)].map(clamp)
  if(!x.every(Number.isFinite))throw Error('Invalid public features')
  return x
}
function value(model,k,x){
  const w=model[k]?.w
  if(!w)return 0
  if(w.length!==x.length||!w.every(Number.isFinite))throw Error('Invalid sequence coefficients')
  return w.reduce((sum,v,j)=>sum+v*x[j],0)
}
export function select(model,p,t,n){
  const x=features(p,t,n)
  if(!x)return 'base'
  let choice='base',best=.018
  for(const k of liveArms){
    const score=value(model,'play/'+k,x)
    if(score>best){best=score;choice=k}
  }
  return choice
}
export function portable(model){
  return Object.fromEntries(liveArms.flatMap(k=>{
    const name='play/'+k
    return model[name]?[[name,{w:model[name].w.slice()}]]:[]
  }))
}
export function better(original,next){
  return !!next.win&&(!original.win||next.losses<=original.losses&&next.rounds<=original.rounds&&
    (next.losses<original.losses||next.rounds<original.rounds))
}
export function order(model,x,available,won){
  // Choose the second experiment conditionally. Both contingent rankings
  // are committed before running either simulation.
  if(!x)return {first:null,miss:null,hit:null}
  const rank=(previous,improved)=>{
    let best=-Infinity,winner=null
    for(const k of pool){
      if(!available[k]||k===previous)continue
      const prefix=won?'polish/':'rescue/'
      const raw=value(model,prefix+k,x)
      const after=prefix+previous+'/'+Number(improved)+'/'+k
      const count=model[after]?.n??0
      const chance=.18+raw+(value(model,after,x)-raw)*count/(count+30)
      const cost=Math.exp(clamp(value(model,'cost/'+k,x)))
      const score=Math.max(.005,chance)/Math.sqrt(cost)
      if(score>best){best=score;winner=k}
    }
    return winner
  }
  const first=rank(null,false)
  return {first,miss:rank(first,false),hit:rank(first,true)}
}
export function learn(model,rows){
  const next=structuredClone(model)
  for(const {x,available,results:r} of rows){
    if(!x)continue
    for(const k of liveArms)observe(next,'play/'+k,x,Number(r[k].win)-Number(r.base.win))
    const prefix=r.base.win?'polish/':'rescue/'
    for(const k of pool){
      if(!available[k])continue
      const y=Number(better(r.base,r[k]))-.18
      observe(next,prefix+k,x,y)
      observe(next,'cost/'+k,x,Math.log(r[k].actions/1500))
      for(const previous of pool){
        if(available[previous]&&k!==previous)
          observe(next,prefix+previous+'/'+Number(better(r.base,r[previous]))+'/'+k,x,y)
      }
    }
  }
  return next
}
