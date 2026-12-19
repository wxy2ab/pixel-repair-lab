// The decision API only sees the current public view. Prepare for a sprint
// before a target is visible. One blocking fighter and one healer at most.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'

export const standard={start:4,through:10,limit:2}
const xy=t=>({x:t.x,y:t.y})
const onBoard=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
export function role(P,u){
  if(!onBoard(u)||u.side||u.type==='leader')return null
  if(['armor','line'].includes(P.formation(u)))return 'shield'
  if(P.stats(u).heal>0)return 'heal'
  return null
}
export function post(P,s,budget=standard){
  if(s.config.victory!=='leaders'||s.round<budget.start||s.round>budget.through)return
  const chief=s.units.find(u=>!u.side&&u.type==='leader'&&onBoard(u))
  if(!chief)return
  const enemies=s.units.filter(t=>t.side&&onBoard(t)&&(!s.fog||P.explored(s,t)))
  // A live engagement should still be managed by the regular combat driver.
  if(enemies.some(t=>P.distance(t,chief)<=P.stats(t).reach+P.stats(t).mp))return
  const candidates=s.units.filter(u=>role(P,u)&&u.hp>=.5*P.stats(u).hp)
  const jobs=['shield','heal'].slice(0,budget.limit)
  const fixed={},open=[]
  for(const duty of jobs){
    const found=candidates.find(u=>role(P,u)===duty&&P.distance(u,chief)===1)
    if(found)fixed[duty]=found.id
    else open.push(duty)
  }
  return {chief,candidates,open,fixed,enemies}
}

// Recompute after each order. A two-step approach is allowed only if it
// closes a real gap. No funds, items, commands or additional attacks.
export function planPost(P,v,used=[],budget=standard){
  if(used.length>=budget.limit)return
  const s=P.v4Visible(v),b=post(P,s,budget)
  if(!b||!b.open.length)return
  const {chief:l,candidates,open,enemies}=b
  const field=publicField(P,s),d=P.distance
  const sites=P.mapOf(s).spawns.filter(t=>t.side&&t.type==='leader')
  const avenue=t=>sites.reduce((n,p)=>n+d(p,l)-d(p,t),0)/Math.max(1,sites.length)
  let best
  for(const u of candidates){
    const duty=role(P,u),gap=d(u,l)
    if(!open.includes(duty)||used.some(t=>t.id===u.id||t.duty===duty)||u.acted||!u.mp||gap<=1||gap>u.mp+2)continue
    if(enemies.some(t=>d(u,t)<=P.stats(t).reach+1))continue
    for(const p of P.moves(v,u.id,true)){
      const after=d(p,l)
      if(p.z||p.special||!p.path?.length||!p.path.every(field.safe)||!field.safe(p))continue
      if(after!==1&&(after!==2||gap-after<2))continue
      if(P.wildAt?.(s,p)||P.defensePreview?.(s,u,p))continue
      const at={...u,...xy(p)}
      const paired=candidates.some(t=>t.id!==u.id&&role(P,t)!==duty&&d(t,l)===1&&d(p,t)===1)
      const value=20*(after===1)+5*(duty==='shield')+3*paired+
        (duty==='shield'?3:-1)*avenue(at)+.06*P.evasion(s,at)-.12*p.cost
      if(!best||value>best.value)best={id:u.id,duty,before:gap,after,lord:xy(l),
        value,action:P.v11Orders.move(u,p)}
    }
  }
  return best
}
export function publicPost(M,v,used=[],budget=standard){
  return planPost(masked(visible(M)),v,used,budget)
}
export function patrol(M,ctx,base,record=()=>{},budget=standard){
  if(!Number.isInteger(budget.limit)||budget.limit<0||budget.limit>2)throw Error('Invalid protection budget')
  const P=masked(visible(M))
  return live=>{
    const assignment=post(P,P.v4Visible(live),budget)
    if(!assignment||!budget.limit)return base(live)
    const locks=Object.values(assignment.fixed),orders=[]
    // Reserved units retain attacks, equipment and support actions. Only
    // their ordinary movement budget is withheld for this turn.
    const view=v=>!locks.length?v:{...v,units:v.units.map(u=>
      !u.side&&locks.includes(u.id)&&u.mp?{...u,mp:0}:u)}
    const turn=base(view(live))
    let end
    return {next(v=live){
      if(!end){
        const a=turn.next(view(v))
        if(a.kind!=='end')return a
        end=a
      }
      const move=planPost(P,v,orders,budget)
      if(move){
        orders.push(move)
        ctx.notify({stage:'post',round:v.round,...move})
        return move.action
      }
      const state=post(P,P.v4Visible(v),budget)
      record({stage:'post',round:v.round,locks,placed:orders.length,fixed:state?.fixed??{}})
      return end
    }}
  }
}
