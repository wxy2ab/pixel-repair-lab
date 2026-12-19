// Add affordable defenders while previously valid placements remain useful.
// Same public threat set as the first experiment. Keep a minimum of 70 for
// offense. The original command cursor receives the board after preparation.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {order} from './mistvale-evolution-cairn-shelter.mjs'
import {alarm,enabled} from './mistvale-evolution-inlet-shieldwatch-policy.mjs'
import {control} from './mistvale-evolution-inlet-field.mjs'
import {alternatives,pressure,project} from './mistvale-evolution-inlet-shieldnet-policy.mjs'

export const methods=['wall','keep']
const front=(P,u)=>['armor','line'].includes(P.formation(u))
const xy=u=>({x:u.x,y:u.y,z:0})
export function screenChoice(P,v,b,sites,locks,quota,keep){
  const {s,lord:l,friends}=b,d=P.distance
  const fixed=friends.filter(t=>d(t,l)===1&&(locks.has(t.id)||t.acted||!t.mp))
  const before=pressure(P,l,sites,fixed)
  let best
  function compare(guard,action,penalty){
    const after=pressure(P,l,sites,[...fixed,guard])
    const benefit=before.cost-after.cost-penalty
    if(benefit>.01&&(!best||benefit>best.benefit)){
      best={guard,action,before,after,benefit}
    }
  }
  const field=publicField(P,s)
  for(const u of friends){
    if(!front(P,u)||locks.has(u.id)||u.acted||!u.mp||d(u,l)>u.mp+1||P.promotable(u))continue
    if(d(u,l)===1)compare(u,null,0)
    for(const p of P.moves(v,u.id,true)){
      if(!field.safe(p)||p.z||d(p,l)!==1||!p.path?.length||!p.path.every(field.safe))continue
      if(P.wildAt?.(s,p)||P.defensePreview?.(s,u,p))continue
      compare({...u,...xy(p)},P.v11Orders.move(u,p),.06+p.cost*.005)
    }
  }
  if(quota>0&&P.v11Orders.funds(s)>keep){
    const types=P.recruitTypes(s).map(type=>P.twilightUnit(s,{type,side:0})).filter(t=>front(P,t))
    const trainee=types.sort((a,b)=>P.stats(a).cost-P.stats(b).cost)[0]
    if(trainee){
      const stat=P.stats(trainee),cost=stat.cost
      for(const p of P.recruitCells(v)){
        if(!field.safe(p)||d(p,l)!==1)continue
        const recruit={kind:'recruit',type:trainee.type,...p}
        const action=P.v11Orders.pay(s,recruit,{gold:cost},keep)
        if(action)compare({...trainee,...xy(p),hp:stat.hp},action,.008*cost)
      }
    }
  }
  return best
}
export function shieldnet(M,ctx,base,record,player,arm){
  if(!methods.includes(arm))throw Error('Unknown protection')
  const P=masked(visible(M)),hold=arm==='keep',locks=new Set()
  let done=false
  const incumbent=control(M,ctx,base,t=>{
    if(t.stage==='decision'){done=true;locks.clear()}
    record(t)
  },player,()=> 'prior')
  return live=>{
    locks.clear()
    if(done||!enabled(P,live))return incumbent(live)
    let driver,n=0,buys=0,current,finishCell
    const assigned=[]
    function prepare(v){
      const b=situation(P,v)
      if(!b)return
      const {lord:l,s}=b
      if(!current){
        const f=order(P,b,player.risk),reason=alarm(f)||(v.round>=6?'patrol':null)
        if(!reason)return
        const sites=alternatives(P,b),before=pressure(P,l,sites,[])
        if(!sites.length)return
        current={reason,before,sites,origin:xy(l),hit:f.hit,dead:f.dead,available:0,round:v.round,
          keep:Math.max(70,P.v11Orders.funds(s)-(hold?32:17))}
      }
      if(finishCell){
        const u=b.friends.find(t=>t.x===finishCell.x&&t.y===finishCell.y)
        if(!u||!front(P,u))throw Error('Guard failed to arrive')
        locks.add(u.id)
        assigned.push({id:u.id,...xy(u),hold:false})
        finishCell=null
      }
      while(locks.size<6){
        const q=screenChoice(P,v,b,current.sites,locks,(hold?2:1)-buys,current.keep)
        if(!q)return
        const {guard:g,action:a}=q
        if(!a){
          locks.add(g.id)
          assigned.push({id:g.id,...xy(g),hold:true})
          continue
        }
        if(a.kind==='recruit')buys++
        if(a.kind==='move'||a.kind==='recruit')finishCell=xy(g)
        ctx.notify({stage:'shieldnet',round:v.round,action:a,arm,before:q.before,after:q.after,
          site:xy(g),funds:P.v11Orders.funds(s),keep:current.keep})
        return a
      }
    }
    return {next(v=live){
      if(!driver){
        const a=n++<32&&prepare(v)
        if(a)return a
        if(current){
          const b=situation(P,v),l=b.lord
          const guards=b.friends.filter(u=>locks.has(u.id))
          const stay=hold&&guards.length>=2&&P.recruitCells(v).length>0
          if(stay)locks.add(l.id)
          record({stage:'shieldnet',...current,assigned,after:pressure(P,l,current.sites,guards),stay,buys,
            funds:P.v11Orders.funds(b.s)})
        }
        driver=incumbent(project(v,locks))
      }
      const a=driver.next(project(v,locks))
      if(a.kind==='move'&&locks.has(a.id))throw Error('Reserved defender left')
      if(a.kind==='use'&&a.item==='tailwind')locks.clear()
      if(a.kind==='use'&&['elixir','hourglass'].includes(a.item))locks.delete(a.id)
      if(a.kind==='end'&&locks.size)record({stage:'shieldnet-held',round:v.round,locks:[...locks]})
      return a
    }}
  }
}
