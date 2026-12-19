// Town time is the binding resource on capped boards. Spend the few
// early slots on a source of income and keep the garrison budget liquid.
import {situation} from './mistvale-evolution-toll-position.mjs'

export const routes={
  caravan:{path:[['market',2],['academy'],['capital',2],['mill',2,2],['market',3],['capital',3],['market',4]],buy:true,until:9,keep:16},
  foundry:{path:[['market'],['quarry',2,2],['capital',2],['market',2,2],['academy'],['capital',3],['quarry',3,2],['market',3,2]],sell:true,until:11,keep:10}
}
export function priority(M,b,q){
  const {s,direct,lord,foes}=b,E=M.economy
  if(direct||foes.some(({u,r})=>M.distance(u,lord)<=2*r.mp+r.reach)||M.townBlocked(s,'actions'))return
  const stock=M.ecoStock(s,0),flow=E.production(s,0),cash=s.gold[0]
  if(q.sell&&cash<18&&!M.townBlocked(s,'trade')){
    const candidates=['metal','stone','wood','crystal'].filter(k=>stock[k]>=5+(k==='metal'?2:3))
      .map(type=>({type,value:5*E.prices(s,type).sell+flow[type]})).sort((a,b)=>b.value-a.value)
    for(const {type,value} of candidates)if(value>=12){
      const sale=M.v11Orders.act('sell',type,{amount:5})
      if(E.quote(s,sale))return sale
    }
  }
  if(M.townBlocked(s,'build'))return
  for(const [type,n=1,branch=1] of q.path){
    const a=M.v11Orders.build(s,type,n,branch,q.keep)
    if(a&&a.op!=='sell'&&(a.op!=='buy'||q.buy&&a.type==='gem'&&cash-a.amount*E.prices(s,'gem').buy>=q.keep))return a
    if(!q.buy||type!=='market'||M.townBlocked(s,'trade'))continue
    const site=s.eco.sites[E.plotIndex(s,type)],level=1+E.siteLevel(site)
    if(level>n||site?.side||M.capitalLevel(s,0)<M.buildingGate(s,type,level).capital)continue
    const cost=E.rankOf({type,level,branch:site?.branch||branch}).cost
    const miss=(cost.gem??0)-stock.gem-flow.gem
    if(miss<=0||cost.wood>stock.wood+flow.wood)continue
    const amount=miss>=3?3:1,buy=M.v11Orders.act('buy','gem',{amount})
    if(cash>=q.keep+amount*E.prices(s,'gem').buy&&E.quote(s,buy))return buy
  }
}
export function grow(M,ctx,base,record,q){
  return live=>{
    if(!M.townLimits(live).actions||live.round>q.until)return base(live)
    const round=live.round
    let count=0,driver
    return {next(v=live){
      if(!driver&&count++<6){
        const b=situation(M,v)
        if(b){
          const s=b.s,action=priority(M,b,q)
          if(count===1)record({round,cash:s.gold[0],funds:M.v11Orders.funds(s),income:M.income(s,0),
            production:M.economy.production(s,0),strength:b.friends.length,direct:b.direct})
          if(action){
            ctx.notify({action,stage:'growth',round,why:action.op})
            return action
          }
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
