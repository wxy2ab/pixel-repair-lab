// Reserve defenders who can benefit from ordinary AI bonding. Selection
// sees current offers and prices, never opponent inventories or future XP.
import {instruct} from './mistvale-evolution-tempo-hard-pivot.mjs'
const wall=t=>t==='armor'||t==='line'
export function talent(M,s,offers,spec){
  const own=s.units.filter(t=>!t.side&&!t.guard&&t.hp>0)
  const defenders=own.filter(t=>wall(M.formation(t))).length
  const weak=defenders<Math.max(2,own.length*.23)
  const score=t=>{
    const role=M.formation(M.twilightUnit(s,{type:t.type,branch:0,side:0}))
    const r=t.rank,price=t.cost
    const burst=Math.max(0,...r.attacks.map(a=>a.damage*a.strikes))
    const materials=Object.entries(price).reduce((n,[k,v])=>n+(k==='gold'?0:v),0)
    const value=r.hp+.66*burst+3.35*r.mp+3.5*r.reach+2*t.quality+
      (spec.escort&&weak&&wall(role)?24:0)
    return value/(price.gold+5+materials*.4)
  }
  const legal=offers.filter(t=>!t.reason&&t.cost.gold+spec.keep<=s.gold[0]&&t.cell&&
    (!s.fog||M.explored(s,t.cell)))
  const pick=legal.sort((a,b)=>score(b)-score(a))[0]
  if(!pick)return
  return {action:{kind:'hireHero',hero:pick.id},price:pick.cost,quality:pick.quality,
    type:pick.type,hp:pick.rank.hp,available:legal.length,defenders}
}
export function command(M,ctx,model,{controller,start,spec},log){
  const prior=instruct(M,ctx,model,controller.phase,log)
  return v=>{
    if(v.round<start||v.round>=start+spec.span)return prior(v)
    let driver,n=0
    return {next(live=v){
      if(!driver){
        if(n<spec.n){
          const s=M.v4Visible(live),q=talent(M,s,M.heroOffers(s),spec)
          if(q){
            const event={round:v.round,stage:'sentry',reason:'elite',...q}
            ctx.notify(event);log.push(event);n++
            return q.action
          }
        }
        driver=prior(live)
      }
      return driver.next(live)
    }}
  }
}
