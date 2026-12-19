// Public selection before the first decision on round five. Search may
// use the completed parent outcome. Never expose that to the live selector.
import {context,risk,styles,player} from './mistvale-evolution-inlet-refuge-policy.mjs'

export function vector(M,v){
  if(v.round!==5)return
  const b=context(M,v)
  if(!b)return
  const {lord:u,s,allies,threats}=b
  const q=risk(M,b,u),r=M.stats(u)
  const n=s.config.sides,rich=M.v11Orders.funds(s)
  const x=[1,+(n===2),+(n===3),+(n===4),+(s.config.mode==='city'),+!s.fog,+(s.config.fog==='all'),
    s.config.size/4,s.config.richness/3,rich/140,s.gold[0]/65,u.hp/r.hp,r.hp/60,+!!u.gear,
    q.evade/45,q.cone/18,q.guards/3,q.danger/35,q.gap/30,+q.heal,+q.fort,q.radius/6,
    M.recruitCells(s).length/6,allies.length/9,allies.filter(t=>M.distance(u,t)<=2).length/5,
    threats.length/12,threats.filter(t=>t.reach>1).length/6,
    threats.filter(t=>M.distance(t.u,u)<=2*t.budget+t.reach).length/4,
    threats.filter(t=>M.distance(t.u,u)<=t.budget+t.reach).length/3]
  if(!x.every(Number.isFinite))throw Error('Bad commander input')
  return x.map(t=>+Math.min(2,Math.max(-2,t)).toFixed(5))
}
export function decide(model,v){
  const dot=w=>{
    if(!w)return 0
    if(w.length!==v.length)throw Error('Wrong leader dimensions')
    const q=v.reduce((n,x,i)=>n+x*w[i],0)
    if(!Number.isFinite(q))throw Error('Nonfinite defense score')
    return q
  }
  if(!v)return 'base'
  let best='base',value=.03
  for(const k of styles){
    const score=dot(model[k]?.live)
    if(score>value){value=score;best=k}
  }
  return best
}
export function controller(model){
  return (M,ctx,base)=>{
    let selected
    return v=>{
      if(v.round===5){
        const k=decide(model,vector(M,v))
        selected=k==='base'?base:player(k)(M,ctx,base)
      }
      return (selected??base)(v)
    }
  }
}
