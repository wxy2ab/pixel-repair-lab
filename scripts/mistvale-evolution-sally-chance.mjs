// Intervene only for a funded strike. The control remains in charge of
// development for the first five turns and whenever we decline the attack.
import {truce} from './mistvale-evolution-truce-play.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {market,advance,forecast} from './mistvale-evolution-sally-policy.mjs'
import {offer,heading} from './mistvale-evolution-sally-strike.mjs'

export const modes={
  reserve:{start:6,minimum:.65,keep:26,blind:2},
  raider:{start:5,minimum:.48,keep:8,blind:4}
}
function order(M,s,u,k,b){
  if(s.bag[k]&&M.usable(s,u,k))return M.v11Orders.item(u,k,k==='prism'?'equip':'use')
  const craft=!!M.economy.recipes[k]
  const a=craft?M.v11Orders.act('craft',k):M.v11Orders.act('train',k,{id:u.id})
  if(M.economy.quote(s,a))return a
  if(b.trade&&M.economy.quote(s,b.trade))return b.trade
}
// Resolve a projected firing line only on surveyed cells. For a dark
// heading, reserve an additional refill and require two attacks in stock.
export function approach(M,s,u,t,field,q,spent,engaged){
  const d=M.distance(u,t.goal),r=M.stats(u),allowance=5-spent
  if(!field.safe(u)||u.acted&&!engaged)return
  if(!t.lord){
    if(engaged||spent>=q.blind||d<2)return
    const doses=Math.max(0,Math.ceil((d-u.mp-r.reach)/r.mp))
    if(doses>q.blind-spent)return
    const need={elixir:doses+1,skyhorn:1,prism:+(!u.gear||u.gear==='boots'),hawkbrew:+!u.tonic}
    if(!u.training?.skill&&market(M,s,{flurry:1}))need.flurry=1
    const b=market(M,s,need)
    if(!b||b.margin<q.keep)return
    b.need=need
    const move=advance(M,s,u,t,field,0).advance
    if(move)return {move,margin:b.margin,doses,blind:true}
    if(u.mp<r.mp&&doses)return {buy:'elixir',budget:b,margin:b.margin,doses,blind:true}
    return
  }
  if(!field.safe(t.lord))return
  const here=d<=r.reach&&M.sight(s,u,t.lord,field.tiles)
  if(u.acted&&!here)return
  if(d>u.mp+r.reach+allowance*r.mp)return
  const line=here?[{p:u,doses:0}]:advance(M,s,u,t,field,allowance).shots
  const shots=line.map(e=>({...e,f:forecast(M,s,u,t.lord,e.p,[])})).filter(e=>e.f)
    .sort((a,b)=>b.f.score-a.f.score)
  const leg=shots[0]
  if(!leg)return
  const a=here?u:{...u,x:leg.p.x,y:leg.p.y,mp:0}
  const b=offer(M,s,a,t.lord,field)
  if(!b||!engaged&&b.kill<q.minimum||engaged&&b.kill<.24&&t.lord.hp>18)return
  const need={elixir:leg.doses,skyhorn:b.horns+Number(!!u.acted)}
  for(const k of b.kit)need[k]=1
  const budget=market(M,s,need)
  if(!budget||!engaged&&budget.margin<q.keep&&b.kill<.90)return
  budget.need=need
  const res={budget,kill:b.kill,margin:budget.margin,doses:leg.doses,horns:b.horns,hp:t.lord.hp}
  if(leg.move)return {...res,move:leg.move}
  if(leg.doses)return {...res,buy:'elixir'}
  if(u.acted)return {...res,buy:'skyhorn'}
  const pool=s.commands?.[0]
  if(pool&&!pool.used&&pool.points>=M.commandTypes.charge.cost)return {...res,charge:true}
  if(b.kit.length)return {...res,buy:b.kit[0]}
  return {...res,attack:b.attack}
}
export function command(M,ctx,spec,record,q){
  const base=truce(M,ctx,spec.intent,()=>'base')
  return live=>{
    const round=live.round
    if(round<q.start||round>14||M.townLimits(live).actions||live.config?.victory!=='leaders')return base(live)
    let driver,n=0,lock,spent=0,shots=0,seen=false,cached
    function step(v){
      const s=M.v4Visible(v)
      if(!s.units.some(t=>!t.side&&t.hp>0&&t.type==='leader'))return
      const c=M.v7Context(s),field=publicField(M,s)
      const choices=lock?[{u:c.line.find(u=>u.id===lock.id),t:c.ranked.find(t=>t.side===lock.side)}]:heading(M,c).slice(0,3)
      for(const {u,t} of choices){
        if(!u||!t?.goal||seen&&!t.lord||shots>=3)continue
        // A transaction changes inventory, not the route or damage. Retain
        // its intent, re-price trades and re-evaluate after use/train/equip.
        let p
        if(cached){
          const a=cached
          cached=null
          const budget=market(M,s,a.budget.need)
          if(budget)p={...a,budget:{...budget,need:a.budget.need},margin:budget.margin}
        }
        p??=approach(M,s,u,t,field,q,spent,shots>0)
        if(!p)continue
        const {move,buy,charge,attack,kill,margin,doses,horns,hp}=p
        let action,reason
        if(move){
          if(!M.moves(v,u.id,false).some(x=>x.x===move.x&&x.y===move.y&&!x.z&&x.path.every(field.safe)))continue
          action=M.v11Orders.move(u,move)
          reason=t.lord?'position':'heading'
        }else if(buy){
          action=order(M,s,u,buy,p.budget)
          if(!action)continue
          if(action.kind==='use'&&buy==='elixir')spent++
          if(action.op==='buy'||action.op==='sell')cached=p
          reason=buy==='elixir'&&!t.lord?'scout':buy
        }else if(charge){
          action={kind:'order',order:'charge',id:u.id};reason='surge'
        }else{
          if(!M.preview(s,u.id,t.lord.id,attack))continue
          action={kind:'attack',id:u.id,target:t.lord.id,attack};reason='strike';shots++
        }
        lock={id:u.id,side:t.side};seen=!!t.lord
        const e={round,stage:'sally',action,reason,seen,actor:u.id,side:t.side,kill,margin,doses,horns,hp}
        ctx.notify(e);record(e);return action
      }
    }
    return {next(v=live){
      if(!driver&&n++<80){
        const a=step(v)
        if(a)return a
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
export function sally(M,ctx,spec,record=()=>{}){
  return command(M,ctx,spec,record,modes.reserve)
}
