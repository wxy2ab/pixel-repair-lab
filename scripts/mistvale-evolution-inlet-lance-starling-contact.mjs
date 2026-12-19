// Trigger from the first public contact on or after R4. Before it, the
// exact incumbent plays. All three alternatives therefore share one prefix.
import {tactic} from './mistvale-evolution-inlet-lance-starling-tactic.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'

const active=u=>!u.guard&&!u.transport&&!u.z&&u.hp>0
const live=(M,s)=>s.units.filter(t=>active(t)&&(!t.side||!s.fog||M.explored(s,t)))
const sides=xs=>new Set(xs.map(t=>t.side)).size
export const options=['isolate','shield','crown']
export function contact(M,v){
  if(v.round<4||v.phase!=='playing'||v.side!==0||![3,4].includes(v.config.sides))return null
  const s=M.v4Visible(v),all=live(M,s),own=all.filter(t=>!t.side),foes=all.filter(t=>t.side)
  const lord=own.find(t=>t.type==='leader')
  if(!lord||!foes.length)return null
  const d=M.distance,ranks=new Map(all.map(t=>[t,M.stats(t)])),r=t=>ranks.get(t)
  const cover=(a,b)=>d(a,b)<=r(a).mp+r(a).reach
  const pressure=foes.filter(t=>own.some(u=>cover(t,u)))
  const target=foes.filter(t=>t.type==='leader'&&own.some(u=>u!==lord&&cover(u,t)))
  if(!pressure.length&&!target.length)return null
  const near=foes.filter(t=>cover(t,lord))
  return {n:v.config.sides,leaders:+(v.config.victory==='leaders'),round:v.round,first:+(v.seat===0),
    limit:+!!v.config.townLimits?.actions,city:+(v.config.mode==='city'),visible:sides(foes),fronts:sides(pressure),
    pressure:pressure.length,near:near.length,third:+target.some(t=>near.some(u=>u.side!==t.side)),
    armor:own.filter(t=>['line','armor'].includes(M.formation(t))&&d(t,lord)<=2).length,
    guards:own.filter(t=>t!==lord&&d(t,lord)<=2).length,crew:own.length-1,
    lord:lord.hp/Math.max(1,r(lord).hp),ready:target.length,
    wind:(s.bag?.tailwind??0)+(s.bag?.elixir??0)}
}
export function crown(build){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),start=build(M,ctx,base,record)
    return initial=>{
      let fallback,target,steps=0
      const moved=new Set()
      function act(v){
        const s=P.v4Visible(v),all=live(P,s),foes=all.filter(t=>t.side)
        const enemies=foes.filter(t=>t.type==='leader')
        const lord=all.find(t=>!t.side&&t.type==='leader')
        if(!lord||!enemies.length)return
        const c=P.v7Context(s),d=P.distance
        if(!c.chief)return
        const threats=new Set(foes.filter(t=>d(t,lord)<=P.stats(t).mp+P.stats(t).reach).map(t=>t.side))
        const ranks=[]
        for(const t of enemies){
          const flank=Array.from(threats).some(side=>side!==t.side)
          // Do not move a chief or abandon the inner guard for another army.
          const line=c.line.filter(u=>active(u)&&u.type!=='leader'&&!u.acted&&
            (!flank||d(u,lord)>2||d(u,t)<=c.range.get(u).reach))
          const shot=salvos(P,s,{...c,line},t,v,{safe:true})
          if(!shot)continue
          const {p,u,f}=shot
          if(f.loss>.14||f.taken>u.hp*.5||f.dealt<=0)continue
          if(p!==u){
            if(moved.has(u.id)||flank&&d(u,lord)<=2)continue
            if(s.fog&&(!P.explored(s,p)||!p.path?.every(q=>P.explored(s,q))))continue
            if(foes.some(q=>q.side!==t.side&&d(p,q)<=P.stats(q).reach))continue
          }
          const merit=shot.score+17*(t.id===target)+18*threats.has(t.side)+24*f.kill-12*flank
          ranks.push({shot,t,flank,merit})
        }
        const best=ranks.sort((a,b)=>b.merit-a.merit)[0]
        if(!best)return
        const {t,flank,shot:{p,u,attack}}=best
        target=t.id
        let action,why
        if(u!==p){
          if(steps>=6)return
          moved.add(u.id)
          action={kind:'move',id:u.id,x:p.x,y:p.y,z:0};why='aim'
        }else{
          if(!P.preview(s,u.id,t.id,attack))return
          const pool=s.commands?.[0]
          if(steps<6&&pool&&!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length){
            action={kind:'order',id:u.id,order:'charge'};why='boost'
          }else{
            action={kind:'attack',id:u.id,target:t.id,attack};why='chief'
          }
        }
        const event={stage:'starling',arm:'crown',round:v.round,why,target,side:t.side,flank,action}
        record(event);ctx.notify(event)
        return action
      }
      return {next(v=initial){
        if(!fallback&&steps<6){
          const a=act(v)
          if(a){steps++;return a}
        }
        fallback??=start(v)
        return fallback.next(v)
      }}
    }
  }
}
export function activate(build,{arm,policy},decision){
  return (M,ctx,base,record)=>{
    const original=build(M,ctx,base,record)
    let selected
    return v=>{
      if(!selected){
        const f=contact(M,v)
        if(f){
          const pick=policy?decision(policy,f):arm
          if(pick!=='base'&&!options.includes(pick))throw Error('Invalid contact route')
          record({stage:'contact',f,pick})
          const reuse=()=>original
          selected=pick==='base'?original:(pick==='crown'?crown(reuse):tactic(reuse,pick))(M,ctx,base,record)
        }
      }
      return (selected??original)(v)
    }
  }
}
