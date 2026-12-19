// A deployment is computed only from the actor's live public board.
// Dates and direction preferences are search parameters, not commands.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {bind,ready,stay,raw,extend} from './mistvale-evolution-toll-hard-quarry.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {stock} from './mistvale-evolution-concert-hard-wind.mjs'
import {target,column} from './mistvale-evolution-truce-hard-wing.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {shots,actions} from './mistvale-evolution-sequence-volley.mjs'

export function schedule(p,players,j){
 const short=p.town>1,duel=players===2,wide=players===4
 const [start,launch,gap,market,width,style,flank,axis,keep]=[
   [short?3:3,short?11:15,short?20:15,2,7,'far',-1,1,0],
   [2,short?9:12,short?16:12,0,6,'near',1,-1,1],
   [4,short?12:16,short?21:16,2,8,'far',1,-1,0],
   [3,short?10:14,short?18:14,1,7,'near',-1,-1,0],
   [2,short?8:11,short?13:10,0,6,'far',1,1,0]
 ][j-1]
 const assault=duel?launch-(short?1:2):launch
 const hold=assault-start
 return {start,launch:assault,hold,span:hold+(wide?8:5),style,flank,axis,market,
  width:duel?18:width,main:duel?22:width+3,extra:12,keep,wind:10,quorum:1,
  stage:duel?hold:short?1:3,standoff:gap,wall:Math.max(8,gap-2),
  buy:12,bind:true,craft:true,volley:true,tonic:true,march:true,finance:short,develop:true}
}

export function harbor(engine,ctx,intent,spec,record){
 const M=masked(engine),prior=truce(engine,ctx,intent,()=>'base'),{start}=spec
 const send=(round,action,reason,info)=>{
   const event={round,action,reason,stage:'harbor-hard',...info}
   record(event)
   ctx.notify(event)
   return action
 }
  let locked,anchor,index=0
  const team=new Set(),aux=new Set()
  return live=>{
    const dt=live.round-start
    if(dt<0||dt>=spec.span)return prior(live)
    const bank=dt<spec.hold
    let driver,n=0,trades=0,used=0,pending,training=0
    const moved=new Set(),advance=new Set(),wait=new Set()
    return {next(v=live){
      const emit=(a,reason,info={})=>send(v.round,a,reason,info)
      if(!driver&&n++<150){
        const s=M.v4Visible(v)
        if(s.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0)){
          if(pending){
            const a=pending;pending=null
            if(M.preview(s,a.id,a.target,a.attack))return emit(a,'confirm')
          }
          const c=front(M,s),r=target(M,c,spec.style,locked)
          if(r){
            const {goal,lord,side}=r
            locked=side;anchor??=side
            const info={goal:[goal.x,goal.y],visible:!!lord,side}
            if(trades++<spec.buy&&!used){
              if(spec.market&&dt<2){
                const q=M.v11Orders.build(s,'market',2,spec.market,0)
                if(q)return emit(q,'income',info)
              }
              const a=s.bag.tailwind&&spec.craft?M.v11Orders.craft(s,'tailwind'):stock(M,s,0)
              if(a)return emit(a,'supply',info)
              if(spec.develop){
                const b=raw(M,s,spec)
                if(b)return emit(b,'lot',info)
                if(spec.market){
                  const a=M.v11Orders.build(s,'market',2,spec.market,0)
                  if(a)return emit(a,'market',info)
                }
              }
            }
            if(spec.bind){
              const a=bind(M,s,c)
              if(a)return emit(a,'link',info)
            }
            if(lord&&!bank){
              const q=shots(M,v,lord.id)
              if(q?.best.length){
                if(q.buff)return emit(q.buff,'surge',info)
                const idx=(spec.order?.[index]??0)%q.best.length
                if(training++<12){
                  const u=q.best[idx].u,a=ready(M,s,u,spec.tonic)
                  if(a)return emit(a,'amplify',{...info,actor:u.id})
                }
                index++
                const [a,b]=actions(q.best[idx],lord.id)
                pending=b
                return emit(a,'opening',{...info,target:lord.id,hp:lord.hp,count:q.best.length,idx})
              }
            }
            if(moved.size<(bank?spec.width:spec.main)){
              for(const u of column(M,c,goal,spec,moved,team)){
                if(bank&&moved.size>=spec.width)break
                if((aux.has(u.id)&&locked===anchor)||wait.has(u.id))continue
                if(bank&&side===anchor&&!team.has(u.id)&&c.line.filter(t=>team.has(t.id)).length>=spec.width)continue
                if(bank&&M.distance(u,goal)<=spec.standoff){wait.add(u.id);moved.add(u.id);team.add(u.id);continue}
                const a=approach(M,v,c,u,goal,bank?spec.standoff:0,spec.flank*1.7)
                if(!a)continue
                moved.add(u.id);team.add(u.id)
                return emit(a,'ride',{...info,before:M.distance(u,goal),after:M.distance(a,goal)})
              }
            }
            // An incense restores every friendly actor in this layer.
            // Advance the second detachment before spending the same item.
            const other=c.ranked.find(t=>t.goal&&t.side!==anchor)
            if((!bank||dt>=spec.stage)&&side===anchor&&other){
              const info2={goal:[other.goal.x,other.goal.y],visible:!!other.lord,side:other.side}
              if(!bank&&other.lord&&spec.volley){
                const q=shots(M,v,other.lord.id)
                if(q?.best.length){
                  const [a,b]=actions(q.best[0],other.lord.id)
                  pending=b
                  return emit(a,'second',{...info2,target:other.lord.id,hp:other.lord.hp,count:q.best.length})
                }
              }
              if(advance.size<spec.extra){
                for(const u of column(M,c,other.goal,{...spec,flank:spec.axis},advance,aux)){
                  if(advance.size>=spec.extra)break
                  if(moved.has(u.id)||wait.has(u.id)||team.has(u.id))continue
                  if(bank&&M.distance(u,other.goal)<=spec.wall){wait.add(u.id);advance.add(u.id);aux.add(u.id);continue}
                  const a=approach(M,v,c,u,other.goal,bank?spec.wall:0,spec.axis*1.7)
                  if(!a)continue
                  advance.add(u.id);aux.add(u.id)
                  return emit(a,'wing',{...info2,before:M.distance(u,other.goal),after:M.distance(a,other.goal)})
                }
              }
            }
            if(!bank&&moved.size+advance.size>=spec.quorum){
              if(used<spec.wind&&M.usable(s,c.chief,'tailwind')){
                const n=moved.size
                moved.clear();advance.clear();used++
                return emit(M.v11Orders.item(c.chief,'tailwind'),'wind',{...info,n})
              }
              const a=spec.march&&extend(M,s,c,goal,team)
              if(a){moved.clear();advance.clear();return emit(a,'march',info)}
            }
          }
        }
      }
      if(bank){
        driver??=ctx.fallback(stay(v,wait))
        return driver.next(stay(v,wait))
      }
      driver??=prior(v)
      return driver.next(v)
    }}
  }
}
