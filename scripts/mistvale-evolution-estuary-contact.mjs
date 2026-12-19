// One ticket per observed enemy leader per turn. The original controller
// keeps its cursor until we issue an actual order. After an intervention it
// must make a fresh plan from the updated board, with its own seat memory.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {approach} from './mistvale-evolution-sally-chance.mjs'
import {market} from './mistvale-evolution-sally-policy.mjs'
import {heading} from './mistvale-evolution-sally-strike.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'

const prompt={start:5,minimum:.48,keep:8,blind:0,width:3}
export const styles={
  opening:{strike:{...prompt,opening:true}},
  contact:{strike:prompt},
  reserve:{strike:{...prompt,width:6,minimum:.70,keep:28},guard:responses.brace},
  rally:{strike:prompt,guard:responses.keep}
}
function issue(M,s,u,t,field,p){
  const {move,buy,budget,charge,attack}=p
  if(move){
    if(M.moves(s,u.id,false).some(x=>x.x===move.x&&x.y===move.y&&!x.z&&x.path.every(field.safe)))
      return M.v11Orders.move(u,move)
    return
  }
  if(buy){
    if(s.bag[buy])return M.usable(s,u,buy)?M.v11Orders.item(u,buy,buy==='prism'?'equip':'use'):null
    const a=M.economy.recipes[buy]?M.v11Orders.act('craft',buy):M.v11Orders.act('train',buy,{id:u.id})
    if(M.economy.quote(s,a))return a
    if(budget.trade&&M.economy.quote(s,budget.trade))return budget.trade
    return
  }
  if(charge){
    if(M.recipients(s,u.id,'charge').length)return {kind:'order',order:'charge',id:u.id}
  }else if(M.preview(s,u.id,t.lord.id,attack))return {kind:'attack',id:u.id,target:t.lord.id,attack}
}
export function interrupt(M,ctx,base,record,q){
  return live=>{
    const {round}=live
    if(round<q.start||round>20||live.config.victory!=='leaders'||M.townLimits(live).actions)return base(live)
    const used=new Set()
    let driver,lock,n=0,at=0,changed=true,spent=0
    function step(v){
      const s=M.v4Visible(v)
      if(!s.units.some(t=>!t.side&&t.hp>0&&t.type==='leader'))return
      const fresh=s.units.filter(t=>t.side&&t.hp>0&&t.type==='leader'&&!used.has(t.id))
      if(!lock&&(!fresh.length||q.opening&&at))return
      const c=M.v7Context(s),field=publicField(M,s)
      if(lock){
        const u=c.line.find(u=>u.id===lock.actor),t=c.ranked.find(t=>t.lord?.id===lock.target)
        if(u&&t&&lock.shots<3){
          const cached=lock.pending
          lock.pending=null
          const b=cached&&market(M,s,cached.budget.need)
          const p=b?{...cached,budget:{...b,need:cached.budget.need},margin:b.margin}:
            approach(M,s,u,t,field,q,spent,lock.shots>0)
          if(p){
            const a=issue(M,s,u,t,field,p)
            if(a)return send(a,p)
          }
        }
        lock=null
      }
      if(!fresh.length||q.opening&&at)return
      const choices=heading(M,c),offers=[]
      for(const goal of fresh){
        used.add(goal.id)
        const candidates=choices.filter(t=>t.t.lord?.id===goal.id).slice(0,q.width)
        for(const {u,t} of candidates){
          const p=approach(M,s,u,t,field,q,spent,false)
          if(!p)continue
          const a=issue(M,s,u,t,field,p)
          if(!a)continue
          offers.push({u,t,p,a,value:150*p.kill-6*p.doses-2*p.horns+.08*p.margin})
        }
      }
      const best=offers.sort((a,b)=>b.value-a.value)[0]
      record({stage:'window',round,at,fresh:fresh.length,offers:offers.length,chosen:best?.u.id??null})
      if(!best)return
      const {u,t,p,a}=best
      lock={actor:u.id,target:t.lord.id,side:t.side,shots:0,at}
      return send(a,p)
    }
    function send(action,p){
      const {actor,target,side,at:trigger}=lock
      const {kill,doses,horns,margin,hp}=p
      if(action.op==='buy'||action.op==='sell')lock.pending=p
      if(p.buy==='elixir'&&action.kind==='use')spent++
      if(action.kind==='attack')lock.shots++
      const reason=p.buy??(p.move?'position':p.charge?'surge':'strike')
      ctx.notify({stage:'intercept',round,trigger,action,actor,target,side,kill,doses,horns,margin,hp,reason})
      return action
    }
    return {next(v=live){
      if(n<80&&(lock||changed&&(!q.opening||!at))){
        const a=step(v)
        if(a){
          n++
          driver=null
          changed=true
          at++
          return a
        }
      }
      driver??=base(v)
      const a=driver.next(v)
      at++
      changed=['move','skill','attack','use','recruit','order'].includes(a.kind)
      return a
    }}
  }
}
export function playStyle(M,ctx,base,record,risk,style){
  const attack=style.strike?interrupt(M,ctx,base,record,style.strike):base
  return style.guard?shelter(M,ctx,attack,risk,style.guard,record):attack
}
