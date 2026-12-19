import {provision} from './mistvale-evolution-inlet-stranded-watch-provision-policy.mjs'
import {watch as cover} from './mistvale-evolution-inlet-stranded-watch-cover-policy.mjs'
import {honest} from './mistvale-evolution-inlet-sanctum-refill.mjs'
import {project} from './mistvale-evolution-inlet-shieldnet-policy.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {warning} from './mistvale-evolution-inlet-stranded-watch-policy.mjs'
export function watch(M,ctx,base,record,method){
  const P=masked(visible(M)),both=method==='both'
  const purchased=new Set()
  const sheltered=v=>{
    const s=P.v4Visible(v),l=s.units.find(u=>!u.side&&u.type==='leader')
    if(both||!l||v.round<5||v.round>10)return base(v)
    const field=publicField(P,s),d=P.distance
    const w=warning(P,s,l)
    const possible=s.units.filter(u=>u.side&&u.hp>0&&!u.z&&(!s.fog||P.explored(s,u))&&d(l,u)<=4*P.stats(u).mp+P.stats(u).reach)
    w.reason||=w.allies<3&&possible.length>=2
    if(!w.reason)return base(v)
    const keep=field.tiles[l.y][l.x]==='k',locks=new Set()
    let support,driver
    if(keep){
      const reserve=s.units.find(u=>!u.side&&!u.z&&u.hp>0&&!u.acted&&u.mp&&u.id!==l.id&&d(u,l)===1)
      if(reserve)locks.add(reserve.id)
    }else{
      for(const u of s.units){
        if(u.side||u.z||u.hp<=0||u.acted||!u.mp||u.id===l.id||d(u,l)>u.mp+1)continue
        if(d(u,l)===1){locks.add(u.id);break}
        const cell=P.moves(v,u.id,true).find(t=>!t.z&&d(t,l)===1&&field.safe(t)&&t.path.every(field.safe)&&!P.wildAt?.(s,t)&&!P.defensePreview?.(s,u,t))
        if(!cell)continue
        support=P.v11Orders.move(u,cell)
        locks.add(u.id)
        break
      }
    }
    return {next(view=v){
      if(support){
        const a=support
        support=null
        ctx.notify({stage:'watch',why:'second',round:view.round,action:a})
        return a
      }
      const active=project(view,locks)
      driver??=base(active)
      const a=driver.next(active)
      if(a.kind==='use'&&a.item==='tailwind')locks.clear()
      if(a.kind==='use'&&['elixir','hourglass'].includes(a.item))locks.delete(a.id)
      return a
    }}
  }
  const main=cover(M,ctx,sheltered,record,'facing')
  return honest(M,live=>{
    if(live.config.victory!=='leaders'||live.round<5||live.round>10)return base(live)
    let driver
    return {next(v=live){
      if(!driver)for(const kind of ['screen','vigor']){
        if(purchased.has(kind))continue
        const a=provision(P,v,kind)
        if(!a)continue
        purchased.add(kind)
        ctx.notify({stage:'watch',why:kind,round:v.round,action:a})
        return a
      }
      driver??=main(v)
      return driver.next(v)
    }}
  },base,record)
}
