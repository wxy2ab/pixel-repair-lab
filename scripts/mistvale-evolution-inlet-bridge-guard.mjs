import {finish} from './mistvale-evolution-inlet-finish-policy.mjs'
import {protection} from './mistvale-evolution-inlet-retry-brief.mjs'

// Respond to a second visible elimination. Leave the publicly known
// home along a flank, optionally buying a refill or using a defensive item.
export function bridge(M,ctx,base,create,q){
  const inner=finish(M,ctx,base,create,q)
  const retired=new Set()
  let watch,depart,home,n=0,steps=0,done=false,moved=false
  return live=>{
    const driver=inner(live)
    return {next(v=live){
      const s=M.v4Visible(v)
      if(watch){
        if(!s.units.some(t=>t.id===watch.id&&t.hp>0)&&(!s.fog||M.explored(s,watch))){
          retired.add(watch.id)
          if(!depart&&retired.size>=2){
            depart=v.round
            const u=s.units.find(t=>!t.side&&t.type==='leader')
            home={x:u.x,y:u.y,z:0}
          }
        }
        watch=null
      }
      const emit=(action,why)=>{
        ctx.notify({stage:'bridge',round:v.round,action,why,mode:q.name})
        return action
      }
      if(!done&&depart===v.round&&n++<24){
        const u=s.units.find(t=>!t.side&&t.type==='leader')
        const {move,craft,item}=M.v11Orders
        if(q.guard){
          for(const kind of q.guard){
            const a=protection(M,v,kind)
            if(a)return emit(a,'cover')
          }
        }
        if(steps<q.steps&&!moved&&u.mp>0&&!u.acted){
          const f=p=>M.evasion(s,{...u,x:p.x,y:p.y})*2+
            (q.axis==='forest'?Number(M.mapOf(s).tiles[p.y][p.x]==='f')*12:0)
          const cells=M.moves(v,u.id).filter(p=>!p.z&&!p.special&&(!s.fog||M.explored(s,p))&&M.distance(p,home)>M.distance(u,home))
          const best=cells.sort((a,b)=>f(b)-f(a))[0]
          if(best){steps++;moved=true;return emit(move(u,best),'relocate')}
        }
        if(steps<q.steps&&moved){
          const a=M.usable(s,u,'elixir')?item(u,'elixir'):!s.bag.elixir&&craft(s,'elixir')
          if(a){
            if(a.kind==='use')moved=false
            return emit(a,'refill')
          }
        }
        done=true
      }
      const a=driver.next(v)
      if(a.kind==='attack')watch=s.units.find(t=>t.id===a.target&&t.side&&t.type==='leader')
      return a
    }}
  }
}
