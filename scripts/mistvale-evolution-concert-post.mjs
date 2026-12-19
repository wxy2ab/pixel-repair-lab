// Protect against a long-range rush after an ordinary allied turn. The
// restart clock is chosen offline. Coordinates, attackers, inventory,
// purchases and the decision to hold are evaluated again on the live view.
import {landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'

const guard=(M,u)=>['line','armor'].includes(M.formation(u))
export function screen(M,s,u){
  const field=publicField(M,s),d=M.distance
  const foes=s.units.filter(t=>t.side&&t.hp>0&&field.safe(t))
  // Consider a ring of shooting positions rather than the exact cell a
  // previous attacker chose. Do not assume an empty fogged approach.
  function rank(t){
    const targets=[]
    for(let y=t.y-3;y<=t.y+3;y++)for(let x=t.x-3;x<=t.x+3;x++){
      const q={x,y,z:0},range=d(q,t)
      if(range<2||range>3||!field.safe(q)||field.tiles[y][x]==='m'||!M.sight(s,q,t,field.tiles))continue
      const weight=1+Math.min(3,foes.filter(v=>d(v,q)<d(v,t)).length)
      targets.push({q,weight})
    }
    return targets
  }
  const own=s.units.filter(v=>!v.side&&v.id!==u.id&&!v.z&&v.hp>0)
  const protectors=own.filter(v=>guard(M,v))
  const current=rank(u)
  function blocked(t,guards,paths){
    let total=0,covered=0
    for(const {q,weight} of paths){
      total+=weight
      if(guards.some(a=>M.canScreen(q,t,a)))covered+=weight
    }
    return covered/Math.max(1,total)
  }
  const start=blocked(u,protectors,current)
  const role=p=>({...p,side:0,hp:1})
  function recruit(){
    if(field.tiles[u.y][u.x]!=='k'||start>.82)return
    const cells=M.recruitCells(s).filter(p=>field.safe(p))
    if(!cells.length)return
    const units=M.recruitTypes(s).map(type=>{
      const a=M.twilightUnit(s,{type,side:0,branch:0})
      return {type,a,cost:M.stats(a).cost}
    }).filter(t=>guard(M,t.a)&&t.cost>0).sort((a,b)=>a.cost-b.cost)
    if(!units.length)return
    const {type,a,cost}=units[0]
    const positions=cells.map(p=>({p,score:blocked(u,[...protectors,{...a,...role(p)}],current)-start}))
      .sort((a,b)=>b.score-a.score)
    const {p,score}=positions[0]
    if(score<.1)return
    const action=M.v11Orders.pay(s,{kind:'recruit',type,x:p.x,y:p.y,z:0},{gold:cost})
    if(action)return {action,score,cost}
  }
  function retreat(){
    if(!u.mp||u.acted||u.guard||u.transport||!field.safe(u))return
    const candidates=landings(M,s,u.id,{root:true}).filter(p=>!p.special&&field.safe(p))
    const score=p=>{
      const at={...u,x:p.x,y:p.y}
      const friends=own.filter(v=>d(v,p)===1)
      const heal=friends.some(a=>M.stats(a).heal>0)
      const tile=field.tiles[p.y][p.x]
      const gap=Math.min(24,...foes.map(v=>d(v,p)))
      // Keeping the recruitment site and nearby healers has value.
      const rough=.7*M.evasion(s,at)+Math.min(3,friends.length)*1.7+3*heal+
        .6*gap+4*(tile==='k')+6*(s.fog&&tile==='f')-.19*p.cost
      return {p,at,rough}
    }
    const options=candidates.map(score).sort((a,b)=>b.rough-a.rough)
    const home=options.find(t=>t.p.hold)
    if(!home)return
    let gain=0,best
    for(const t of options.slice(0,9)){
      if(t.p.hold)continue
      const guard=blocked(t.at,protectors,rank(t.at))
      const improvement=t.rough-home.rough+14*(guard-start)
      if(improvement>gain){gain=improvement;best=t.p}
    }
    if(best)return {action:{kind:'move',id:u.id,x:best.x,y:best.y,z:0},score:gain}
  }
  return {recruit,retreat}
}
export function reinforce(M,ctx,intent,start,mode,record){
  const P=masked(M),standard=finish(M,ctx,staged(P,ctx,intent,'both'),()=>{})
  return live=>{
    const driver=standard(live),round=live.round
    if(round<start||round>=start+3)return driver
    let end,closed=false,attempts=0,hired=0
    function send(action,reason,score=0){
      if(action.kind==='economy'&&!M.economy.quote(M.v4Visible(current),action))throw Error('Unfunded purchase')
      const e={round,action,stage:'reinforce',reason,score}
      ctx.notify(e)
      record(e)
      return action
    }
    let current
    return {next(v=live){
      if(!end){
        const a=driver.next(v)
        if(a.kind!=='end')return a
        end=a
      }
      if(closed||attempts++>=12)return end
      current=v
      const s=P.v4Visible(v),u=s.units.find(t=>!t.side&&t.type==='leader'&&t.hp>0)
      if(!u||u.z)return end
      const pool=s.commands?.[0]
      if(pool&&!pool.used&&pool.points>=M.commandTypes.ward.cost&&M.recipients(s,u.id,'ward').length)
        return send({kind:'order',order:'ward',id:u.id},'ward')
      if(u.hp+8<=M.stats(u).hp){
        if(M.usable(s,u,'potion'))return send({kind:'use',item:'potion',id:u.id},'heal')
        const a=M.v11Orders.craft(s,'potion')
        if(a)return send(a,'heal')
      }
      const plan=screen(P,s,u)
      if(mode==='guard'&&hired<2){
        const option=plan.recruit()
        if(option){
          if(option.action.kind==='recruit')hired++
          return send(option.action,'screen',option.score)
        }
      }
      closed=true
      const q=plan.retreat()
      if(q)return send(q.action,'terrain',q.score)
      return end
    }}
  }
}
