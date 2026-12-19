// Inspect only the ordinary controller's *current* proposed commitment.
// Until one protected window actually changes an order, its memory, economy,
// scouting, focus choices and movement are left in the original controller.
import {scan} from './mistvale-evolution-inlet-crown-threat.mjs'

export const arms=['rush','wait','supply']
const byId=(s,id)=>s.units.find(u=>u.id===id)
const same=(a,b)=>a.kind===b.kind&&a.id===b.id&&a.target===b.target&&a.attack===b.attack&&
  a.item===b.item&&a.order===b.order&&a.x===b.x&&a.y===b.y&&a.op===b.op&&a.type===b.type&&a.amount===b.amount

function affordable(M,v){
  if(v.bag.skyhorn||v.bag.hourglass)return null
  const order=M.v11Orders.craft(v,'skyhorn')
  return order&&M.economy.quote(v,order)?order:null
}
// Compute an option, never an action entitlement. The supply path can
// restore one attack only after actually paying for and using a horn.
export function inventory(M,v){
  const s=M.v4Visible(v)
  if(!s.units.some(u=>!u.side&&u.type==='leader'))return null
  const foes=s.units.filter(u=>u.side&&u.type==='leader'&&(!s.fog||M.explored(s,u)))
  if(!foes.length)return null
  const ordinary=scan(M,v)[0]
  const order=affordable(M,v)
  let supplied=null
  if(order&&s.units.some(u=>!u.side&&!u.guard&&!u.z&&foes.some(t=>
    M.distance(u,t)<=M.stats(u).reach+(u.acted?0:u.mp)))){
    const projected={...v,bag:{...v.bag,skyhorn:1}}
    const q=scan(M,projected)[0]
    if(q?.shots.some(p=>p.refresh==='skyhorn')&&q.prob>=(ordinary?.prob??0)+.09)supplied=q
  }
  return {ordinary:ordinary??null,supplied,order}
}
function command(M,v,plan,charge){
  const shot=plan.shots[0],{id,x,y,target,attack,refresh}=shot
  const u=byId(v,id)
  if(!u||u.side)return null
  if(refresh){
    if(!M.usable(v,u,refresh))return null
    return {kind:'use',id,item:refresh}
  }
  if(shot.move){
    const p=M.moves(v,id,false).find(t=>!t.z&&t.x===x&&t.y===y)
    return p?{kind:'move',id,x,y,z:0}:null
  }
  if(!M.preview(v,id,target,attack))return null
  const pool=v.commands[0]
  if(charge&&!pool.used&&pool.points>=M.commandTypes.charge.cost&&plan.prob<.98){
    const attackers=new Set(plan.shots.map(t=>t.id))
    let best
    for(const a of v.units){
      if(a.side||a.guard||a.z||M.distance(a,u)>1)continue
      const cluster=M.recipients(v,a.id,'charge').filter(t=>attackers.has(t.id)).length
      if(cluster&&(!best||cluster>best.cluster))best={id:a.id,cluster}
    }
    if(best)return {kind:'order',id:best.id,order:'charge'}
  }
  return {kind:'attack',id,target,attack}
}
export function conflict(plan,proposed){
  if(proposed.kind==='end')return true
  return proposed.kind==='attack'&&plan.shots.some(t=>t.id===proposed.id)
}
export function proposal(M,v,prior,first,arm,view){
  const rush=arm==='rush'
  if(rush?!first:!['end','attack'].includes(prior.kind))return null
  if(prior.kind==='attack'&&byId(v,prior.target)?.type==='leader')return null
  const candidates=view??inventory(M,v)
  if(!candidates)return null
  const spend=arm==='supply'&&!!candidates.supplied
  const plan=spend?candidates.supplied:candidates.ordinary
  if(!plan||!rush&&!conflict(plan,prior))return null
  const limit=rush?.6:prior.kind==='end'?.16:spend?.38:.34
  if(plan.prob<limit)return null
  if(plan.shots.some(t=>byId(v,t.id)?.type==='leader'&&(t.loss>.025||t.move&&plan.prob<.9)))return null
  const action=spend?candidates.order:command(M,v,plan,arm==='supply')
  if(!action||same(action,prior))return null
  return {target:plan.target,prob:plan.prob,damage:plan.damage,hp:plan.hp,shots:plan.shots,
    paidSupply:spend,prior,action}
}
// A spent unit, gear, available commands, paths and real damage can all
// change between two shots. Never execute a second stored prediction.
export function continuation(M,v,arm,target,needHorn){
  if(!byId(v,target))return null
  if(needHorn&&!v.bag.skyhorn){
    const purchase=affordable(M,v)
    if(purchase)return purchase
  }
  const plan=scan(M,v).find(t=>t.target===target)
  if(!plan||plan.prob<.025&&plan.damage<plan.hp*.4)return null
  const p=plan.shots[0]
  if(byId(v,p.id)?.type==='leader'&&(p.loss>.025||p.move&&plan.prob<.9))return null
  return command(M,v,plan,arm==='supply')
}
export function driver(arm){
  if(!arms.includes(arm))throw Error('Unknown crown execution')
  return (M,ctx,base,record)=>{
    let used=false
    return v=>{
      if(used||v.config.victory!=='leaders')return base(v)
      const turn=base(v)
      let first=true,mark=null,remaining=32,buying=false,back
      return {next(live=v){
        if(back)return back.next(live)
        let action
        if(!mark){
          const prior=turn.next(live)
          mark=proposal(M,live,prior,first,arm)
          first=false
          if(!mark)return prior
          used=true;buying=mark.paidSupply
          record({stage:'crown',arm,round:live.round,mark})
          action=mark.action
        }else if(--remaining>0){
          if(live.bag.skyhorn)buying=false
          action=continuation(M,live,arm,mark.target,buying)
        }
        if(!action){
          back=base(live)
          return back.next(live)
        }
        ctx.notify({stage:'crown',arm,action,round:live.round})
        return action
      }}
    }
  }
}
