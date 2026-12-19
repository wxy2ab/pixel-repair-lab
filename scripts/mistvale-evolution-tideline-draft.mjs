// Same history to round five, then price the next hero or the next
// ranged / screen pair. The ordinary AI can spend any unused balance.
import {situation} from './mistvale-evolution-toll-position.mjs'
import {hire} from './mistvale-evolution-delta-cover.mjs'

export const plans={guild:{role:'hero',until:12,keep:9},line:{role:'company',until:12,keep:9}}
const wall=(M,t)=>['armor','line'].includes(M.formation(t))
export function value(r,cost,front,need){
  const shot=Math.max(...r.attacks.map(w=>w.strikes*w.damage+16*w.reach))
  return (shot+.75*r.hp+3*r.mp+4*(r.heal||0)+9*Number(!!r.mobility?.fly)+
    34*Number(need&&front)+15*Number(need&&r.heal>0))/(cost+2)**.83
}
function hall(M,b,v,q){
  const {s,friends,lord}=b,E=M.economy
  if(!E.has(s,0,'hall'))return M.v11Orders.build(s,'hall',1,1,q.keep)
  const need=!friends.some(t=>M.distance(t,lord)<4&&wall(M,t))
  const offers=M.heroOffers(v).filter(t=>!t.hired&&t.cell).map(t=>{
    const u=M.twilightUnit(s,{type:t.type,side:0}),r=M.baseRank(u)
    const cost=Object.entries(t.cost).reduce((n,[k,z])=>n+z*(k==='gold'?1:E.prices(s,k).buy),0)
    return {...t,score:value(r,cost,wall(M,u),need)}
  }).sort((a,b)=>b.score-a.score)
  for(const t of offers){
    const a={kind:'hireHero',hero:t.id}
    if(!t.reason&&s.gold[0]>=q.keep+t.cost.gold)return a
    if(t.reason){
      const trade=M.v11Orders.pay(s,a,t.cost,q.keep)
      if(trade?.kind==='economy')return trade
    }
  }
}
function company(M,b,v,q){
  const {s,lord,friends,foes}=b,d=M.distance
  const nearby=friends.filter(u=>d(lord,u)<6)
  if(nearby.length>=3&&nearby.filter(t=>wall(M,t)).length*3<nearby.length){
    const a=hire(M,v,b,true)
    if(a)return a
  }
  const cells=M.recruitCells(v).filter(p=>!s.fog||M.explored(s,p))
  if(!cells.length)return
  const goal=foes.map(t=>t.u).sort((a,b)=>d(lord,a)-d(lord,b))[0]??M.v7Context(s).ranked.find(t=>t.goal)?.goal??lord
  const options=[]
  for(const type of M.recruitTypes(s)){
    const u=M.twilightUnit(s,{side:0,type}),r=M.stats(u)
    if(r.reach<2)continue
    const score=value(r,r.cost,wall(M,u),false)+.65*r.reach
    options.push({type,score,cost:r.cost})
  }
  const position=p=>-2*d(p,goal)+3*nearby.filter(u=>wall(M,u)&&d(p,u)===1).length
  cells.sort((a,b)=>position(b)-position(a))
  for(const {type,cost} of options.sort((a,b)=>b.score-a.score)){
    const a=M.v11Orders.pay(s,{kind:'recruit',type,...cells[0]},{gold:cost},q.keep)
    if(a)return a
  }
}
export function enlist(M,ctx,base,record,q){
  return live=>{
    const {round}=live
    if(round<5||round>q.until||!M.townLimits(live).actions)return base(live)
    let controller,n=0,added=0
    return {next(v=live){
      if(!controller&&added<2&&n++<8){
        const b=situation(M,v)
        if(b&&!b.direct&&b.friends.length<19&&M.recruitCells(v).length){
          const action=q.role==='hero'?hall(M,b,v,q):company(M,b,v,q)
          if(action){
            if(action.kind!=='economy')added++
            ctx.notify({stage:'conversion',round,action,why:q.role,cash:b.s.gold[0],strength:b.friends.length})
            return action
          }
        }
      }
      controller??=base(v)
      return controller.next(v)
    }}
  }
}
