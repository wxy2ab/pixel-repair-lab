import {provision} from './mistvale-evolution-inlet-stranded-watch-provision-policy.mjs'
import {cover} from './mistvale-evolution-inlet-stranded-watch-cover-policy.mjs'
import {honest} from './mistvale-evolution-inlet-sanctum-refill.mjs'
import {project} from './mistvale-evolution-inlet-shieldnet-policy.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {warning,watch as ready} from './mistvale-evolution-inlet-stranded-watch-policy.mjs'
export function watch(M,ctx,base,record,method){
  const P=masked(visible(M)),purchased=new Set(),main=ready(M,ctx,base,record,'stand')
  return honest(M,live=>{
    if(live.config.victory!=='leaders'||live.round<5||live.round>10)return base(live)
    const locks=new Set()
    let driver,deployed=false
    return {next(v=live){
      if(!driver)for(const kind of ['screen','vigor']){
        if(purchased.has(kind))continue
        const a=provision(P,v,kind)
        if(!a)continue
        purchased.add(kind)
        ctx.notify({stage:'watch',why:kind,round:v.round,action:a})
        return a
      }
      if(!driver&&!deployed){
        deployed=true
        const s=P.v4Visible(v),l=s.units.find(t=>!t.side&&t.hp>0&&t.type==='leader')
        if(l&&warning(P,s,l).reason){
          const g=cover(P,v,s,l,l,method==='lodge')
          if(g){
            record({stage:'cover',round:v.round,choice:g})
            locks.add(g.id)
            if(g.action){
              ctx.notify({stage:'watch',why:'cover',round:v.round,action:g.action})
              return g.action
            }
          }
        }
      }
      const active=project(v,locks)
      driver??=main(active)
      const a=driver.next(active)
      if(a.kind==='use'&&a.item==='tailwind')locks.clear()
      if(a.kind==='use'&&['elixir','hourglass'].includes(a.item))locks.delete(a.id)
      return a
    }}
  },base,record)
}
