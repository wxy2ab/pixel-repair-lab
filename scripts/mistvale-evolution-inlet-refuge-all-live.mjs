// Make one strategic decision in the first public frame of round four.
// The chosen controller replans individual orders on each live position.
import {styles as defense,player as shelter} from './mistvale-evolution-inlet-refuge-policy.mjs'
import {styles as offense,player as push,choose} from './mistvale-evolution-inlet-refuge-counter.mjs'
export {offense,defense}
export const styles=[...offense,...defense]
export function vector(M,v){
  if(v.round!==4||v.config.victory!=='leaders'||v.config.townLimits?.actions)return null
  const s=M.v4Visible(v),c=M.v7Context(s)
  const t=c.ranked.find(t=>t.lord)??c.ranked.find(t=>t.goal)
  if(!t?.goal||!c.chief)return null
  const [a,b]=choose(M,c,t.goal,'marksman')
  const unit=x=>c.line.find(t=>t.id===x?.id),first=unit(a)
  const r=first&&c.range.get(first),n=s.config.sides,E=M.economy
  const x=[1,+(n===2),+(n===3),+(n===4),+(s.config.mode==='city'),+!s.fog,+(s.config.fog==='all'),
    s.config.size/4,s.config.richness/3,M.v11Orders.funds(s)/140,s.gold[0]/65,
    +!!t.lord,M.distance(c.chief,t.goal)/30,c.line.length/9,c.foes.length/12,
    c.threats.length/3,s.commands[0].points/5,c.chief.hp/60,(t.lord?.hp??0)/60,
    +E.has(s,0,'sanctum',1,2),+E.has(s,0,'sanctum',1,4),+E.has(s,0,'academy',1),
    +E.has(s,0,'forge',1,2),(a?.score??0)/70,(b?.score??0)/70,(a?.loads??8)/5,(b?.loads??8)/5,
    (r?.mp??0)/10,(r?.reach??0)/3,(r?.hp??0)/50,(r?.attacks[0].strikes??0)/5]
  if(!x.every(Number.isFinite))throw Error('Invalid column features')
  return x.map(t=>+Math.max(-2,Math.min(2,t)).toFixed(5))
}
export function score(w,v){
  if(!w||!v)return 0
  if(w.length!==v.length)throw Error('Wrong strategy dimension')
  const y=w.reduce((s,x,i)=>s+x*v[i],0)
  if(!Number.isFinite(y))throw Error('Invalid choice')
  return y
}
export function select(model,v){
  if(!v)return 'base'
  let best='base',value=.03
  for(const k of styles){
    const y=score(model[k]?.live,v)
    if(y>value){best=k;value=y}
  }
  return best
}
export function controller(model){
  return (M,ctx,base,record)=>{
    let act=base
    return v=>{
      if(v.round===4){
        const k=select(model,vector(M,v))
        if(k!=='base')act=(defense.includes(k)?shelter:push)(k)(M,ctx,base,record)
      }
      return act(v)
    }
  }
}
