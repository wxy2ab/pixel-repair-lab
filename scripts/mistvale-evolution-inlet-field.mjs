// Public snapshot immediately after a visible commander falls. Never use
// match progress from a replay, hidden inventories, or future rolls.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {order,reinforce} from './mistvale-evolution-cairn-shelter.mjs'
import {fill} from './mistvale-evolution-cairn-formation.mjs'
import {field} from './mistvale-evolution-estuary-force.mjs'
import {lookup} from './mistvale-evolution-estuary-choose.mjs'
import {afterKill} from './mistvale-evolution-tideline-hold-live.mjs'

export const branches=['prior','wheel','chase','rampart','cache']
const ready=u=>!u.acted&&!u.transport&&!u.guard&&u.hp>0
const nearest=(items,f,limit=12)=>Math.min(limit,...items.map(f))
export function picture(P,b,fallen,risk){
  const {s,lord,friends}=b,c=P.v7Context(s),d=P.distance
  const {x,hit,dead,risk:danger}=order(P,b,risk)
  const remaining=c.ranked.filter(t=>t.goal&&(t.lord||t.side!==fallen))
  const aims=remaining.map(t=>t.lord??t.goal)
  const launches=friends.filter(u=>ready(u)&&P.stats(u).reach>=2).map(u=>{
    const r=P.stats(u)
    const gap=nearest(aims,t=>Math.max(0,d(u,t)-r.reach-u.mp)/Math.max(1,r.mp))
    return {gap,range:r.reach,left:u.mp,power:Math.max(...r.attacks.map(a=>a.strikes*a.damage))}
  })
  const next=nearest(launches,t=>t.gap)
  const points=s.commands?.[0],inventory=s.bag
  const local=friends.filter(u=>d(lord,u)<=2)
  const panel={...x,hit,dead,danger,remaining:aims.length,free:launches.length,
    mobile:launches.filter(u=>u.left).length,here:launches.filter(u=>!u.gap).length,
    close:launches.filter(u=>u.gap<=1).length,next,
    firepower:launches.reduce((n,u)=>n+u.power/(1+u.gap),0),
    strength:friends.reduce((n,u)=>n+u.hp,0),
    spare:points&&!points.used?points.points:0,medicine:inventory.potion??0,
    refill:inventory.elixir??0,windStock:inventory.tailwind??0,horns:inventory.skyhorn??0,
    recruit:P.recruitCells(s).length,liquid:s.gold[0],defense:P.evasion(s,lord),
    heal:local.reduce((n,u)=>n+(P.stats(u).heal||0),0),
    front:local.filter(u=>['armor','line'].includes(P.formation(u))).length,
    exposedBow:local.filter(u=>P.stats(u).reach>=2&&ready(u)).length}
  for(const k in panel){
    if(!Number.isFinite(panel[k]))throw Error('Invalid public feature '+k)
    panel[k]=Math.round(panel[k]*1000)/1000
  }
  return panel
}
// Recheck before the next purchase. A retreat from the keep is expensive:
// prefer a screen and recovery in place, or a supply for a later attack.
function restock(P,v,b,q,limit){
  const {s,lord,friends}=b,{funds,item,craft,lesson}=P.v11Orders
  const reserve=Math.max(0,limit)
  const deficit=P.stats(lord).hp-lord.hp
  if(deficit>=10){
    const heal=P.usable(s,lord,'potion')?item(lord,'potion'):!s.bag.potion&&craft(s,'potion',reserve)
    if(heal)return heal
  }
  if(q==='cache'&&funds(s)>reserve){
    for(const type of ['skyhorn','tailwind','elixir']){
      if(s.bag[type])continue
      const a=craft(s,type,reserve)
      if(a)return a
    }
  }
  const adjacent=friends.filter(u=>P.distance(u,lord)===1)
  if(q==='rampart'&&adjacent.length<4){
    const a=reinforce(P,b,{threats:[]})||fill(P,v,b,reserve)
    if(a)return a
  }
  if(!lord.gear){
    const a=P.usable(s,lord,'cloak')?item(lord,'cloak','equip'):!s.bag.cloak&&craft(s,'cloak',reserve)
    if(a)return a
  }
  const a=lesson(s,lord,'vigor',reserve)||lesson(s,lord,'ironhide',reserve)
  if(a)return a
  const pool=s.commands?.[0]
  if(q==='rampart'&&pool&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&P.recipients(s,lord.id,'ward').length)
    return {kind:'order',id:lord.id,order:'ward'}
}
function reserveTurn(P,ctx,base,q,start){
  return live=>{
    if(live.round>start+1)return base(live)
    let driver,n=0
    const keep=Math.max(q==='cache'?18:8,P.v11Orders.funds(live)-48)
    return {next(v=live){
      if(!driver&&n++<16){
        const b=situation(P,v),a=b&&restock(P,v,b,q,keep)
        if(a){
          ctx.notify({stage:'reserve',round:v.round,action:a,why:q})
          return a
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
// Watch the exact order actually returned by the incumbent. The two
// continuations observe that same attack once. They never issue a command
// or advance an AI until selected from the following visible board.
export function control(M,ctx,base,record,player,choose){
  const P=masked(visible(M))
  let initial,active,watch,chosen=false
  return live=>{
    if(live.config.victory!=='leaders'||M.townLimits(live).actions)return base(live)
    if(!initial)initial=field(M,ctx,base,record,player.risk,player.options[lookup(live.config,player.policy)])
    if(live.config.sides===2)return initial(live)
    if(active)return active(live)
    let turn
    return {next(v=live){
      if(watch){
        const {id,side,modes}=watch
        watch=null
        if(!P.v4Visible(v).units.some(t=>t.hp>0&&t.id===id)){
          chosen=true
          const b=situation(P,v)
          if(b){
            const x=picture(P,b,side,player.risk),arm=choose(x)
            if(!branches.includes(arm))throw Error('Invalid continuation')
            record({stage:'decision',arm,x,round:v.round})
            if(arm!=='prior'){
              active=modes[arm]??reserveTurn(P,ctx,base,arm,v.round)
              turn=active(v)
            }
          }
        }
      }
      turn??=initial(v)
      const a=turn.next(v)
      if(!chosen&&a.kind==='attack'){
        const target=P.v4Visible(v).units.find(u=>u.side&&u.type==='leader'&&u.id===a.target)
        if(target){
          const modes={}
          for(const arm of ['wheel','chase']){
            const observe=()=>({next:()=>a})
            const t=afterKill(M,ctx,base,record,player.risk,observe,arm==='wheel'?'wings':'counter')
            if(t(v).next(v)!==a)throw Error('Changed attack')
            modes[arm]=t
          }
          watch={id:target.id,side:target.side,modes}
        }
      }
      return a
    }}
  }
}
