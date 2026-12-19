// Compare two ways to pay for protection. Reserve the single daily
// workshop slot for a refill before requesting training, then delay
// commitment by the approach distance. In fog, use scouts or a wing.
import {shelter} from './mistvale-evolution-inlet-jetty-sanctuary.mjs'
import {horse} from './mistvale-evolution-inlet-ferry-raid-horse.mjs'
import {policy} from './mistvale-evolution-inlet-ferry-formation.mjs'
export function response(style){
  if(!['ring','refuge'].includes(style))throw Error('Unknown reserve')
  return (M,ctx,base,record)=>{
    const ring=style==='ring'
    const start=ring?5:4
    const probe=policy({arm:ring?'wing':'scout',start})(M,ctx,base,record)
    const advance=horse({start,min:3,width:0,go:9})(M,ctx,base,record)
    const attack=horse({start,min:3,width:0,go:8})(M,ctx,base,record)
    const dispatch=v=>{
      const own=v.units.filter(t=>!t.side&&t.hp>0&&!t.guard&&!t.transport)
      const chief=own.find(u=>u.type==='leader')
      const lord=v.units.find(u=>u.side&&u.type==='leader'&&(!v.fog||M.explored(v,u)))
      if(!lord||!chief)return probe(v)
      const eta=own.filter(u=>u!==chief).map(u=>{
        const r=M.stats(u)
        return (M.distance(u,lord)-r.reach)/r.mp
      }).sort((a,b)=>a-b)
      const stock=v.bag.tailwind??0
      const ready=eta.length>=4&&eta[3]<=stock+(ring?.4:.85)
      return ready?attack(v):advance(v)
    }
    const guard=shelter(style)(M,ctx,dispatch,record)
    return v=>{
      if(v.config.sides!==2||v.config.victory!=='leaders')return base(v)
      let driver,attempted=false
      return {next(now=v){
        if(!attempted&&v.round>=6&&v.round<=9){
          attempted=true
          const s=M.v4Visible(now)
          const action=M.v11Orders.craft(s,'tailwind')
          if(action){
            ctx.notify({stage:'reserve',why:'refill',round:now.round,action})
            return action
          }
        }
        if(!driver){
          const active=now.round>=(ring?8:7)
          driver=active?guard(now):dispatch(now)
        }
        return driver.next(now)
      }}
    }
  }
}
