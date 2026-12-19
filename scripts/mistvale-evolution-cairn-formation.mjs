// Prepare before the opponent enters ordinary attack range. Use unspent
// orders at the handoff; do not insert anything into the opponent's turn.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
export const presets={
  ring:{start:6,before:0,after:6,reserve:10},
  close:{start:6,before:3,after:6,reserve:30},
  refuge:{start:4,before:0,after:0,reserve:0,hide:true}
}
const fighter=(P,u)=>['line','armor'].includes(P.formation(u))
const alive=u=>!u.acted&&!u.guard&&u.hp>0&&!u.z&&!u.transport
const unit=(P,s,type)=>P.twilightUnit(s,{type,side:0})
function defenders(P,s){
  return P.recruitTypes(s).map(type=>{
    const t=unit(P,s,type),r=P.stats(t),a=P.auraOf(t)
    const guard=Number(fighter(P,t))
    const wall=Number(a&&['guard','magicDefense','physicalDefense'].includes(a.stat)||0)
    const rune=Number(P.abilities(t).includes('ward'))
    return {type,guard,wall,rune,cost:r.cost}
  })
}
export function rankGuard(t,need){
  return (20*t.guard+11*t.wall*need.wall+13*t.rune*need.rune+6)/t.cost
}
export function fill(P,v,b,keep){
  const {s,lord,friends,foes}=b,d=P.distance
  const field=publicField(P,s)
  const cells=P.recruitCells(v).filter(p=>field.safe(p))
  if(!cells.length)return
  const neighbours=friends.filter(u=>d(u,lord)===1)
  const need={wall:+!neighbours.some(t=>P.auraOf(t)?.stat==='guard'),
    rune:+!neighbours.some(t=>P.abilities(t).includes('ward'))}
  const options=defenders(P,s).sort((a,b)=>rankGuard(b,need)-rankGuard(a,need))
  const goals=foes.length?foes.map(t=>t.u):P.v7Context(s).ranked.map(t=>t.goal).filter(Boolean)
  const coverage=p=>goals.reduce((n,t)=>n+Number(d(p,t)<d(lord,t))/(2+d(lord,t)),0)
  cells.sort((a,b)=>coverage(b)-coverage(a))
  for(const {type,cost} of options){
    const buy=P.v11Orders.pay(s,{kind:'recruit',type,...cells[0]},{gold:cost},keep)
    if(buy)return buy
  }
}
function blessing(P,b){
  const {s,lord,friends}=b
  for(const u of friends){
    if(!alive(u)||P.distance(lord,u)>2)continue
    for(const skill of ['ward','veil'])if(P.skillPreview(s,u.id,skill,lord.id))
      return {kind:'skill',id:u.id,skill,target:lord.id}
  }
}
// The opposing scout knows the original keep but not the commander's new
// position. Prefer an explored square outside incoming scouting corridors.
export function conceal(P,b,home){
  const {s,lord,foes}=b
  if(!s.fog||!alive(lord)||!lord.mp)return
  const field=publicField(P,s),d=P.distance
  const axes=P.mapOf(s).spawns.filter(t=>t.type==='leader'&&t.side)
  let best
  for(const p of landings(P,s,lord.id,{root:true})){
    if(!field.safe(p)||p.z||!p.hold&&p.special)continue
    const away=d(home,p)
    const exposure=Math.min(12,...axes.map(t=>Math.max(0,d(p,t)+away-d(home,t))))
    const danger=foes.reduce((n,{u,r})=>n+Math.max(0,2*r.mp+r.reach-d(p,u)),0)
    const cover=field.tiles[p.y][p.x]==='f'?5:0
    const score=2*exposure+4*Math.min(8,away)+cover+.25*P.evasion(s,{...lord,x:p.x,y:p.y})-4*danger+(p.hold?3:0)
    if(!best||best.score<score)best={score,p}
  }
  if(best&&!best.p.hold)return P.v11Orders.move(lord,best.p)
}
export function protect(M,ctx,base,q,record=()=>{}){
  const P=masked(visible(M))
  let home
  return live=>{
    const round=live.round
    if(round<q.start||round>16||P.townLimits(live).actions||live.config.victory!=='leaders'||q.hide&&!live.fog)return base(live)
    const state=situation(P,live)
    if(!state)return base(live)
    home??={x:state.lord.x,y:state.lord.y,z:0}
    let driver,ended,steps=0,relocated=false
    const stats={round,stage:'cairn',start:state.friends.filter(t=>P.distance(state.lord,t)===1).length,
      visible:state.foes.length,direct:state.direct,actions:[]}
    record(stats)
    function decide(v,b,before){
      const {lord,s,friends}=b
      if(q.hide){
        if(!before||relocated)return
        relocated=true
        return conceal(P,b,home)
      }
      const limit=before?q.before:q.after
      const count=friends.filter(t=>P.distance(lord,t)===1).length
      if(before&&limit){
        const action=blessing(P,b)
        if(action)return action
      }
      if(limit>count){
        const action=fill(P,v,b,before?q.reserve:0)
        if(action)return action
      }
      if(!before){
        const action=blessing(P,b)
        if(action)return action
        const pool=s.commands?.[0]
        if(pool&&!pool.used&&pool.points>=2&&P.recipients(v,lord.id,'ward').length)
          return {kind:'order',order:'ward',id:lord.id}
      }
    }
    return {next(v=live){
      for(;;){
        if(driver&&!ended){
          const a=driver.next(v)
          if(a.kind!=='end')return a
          ended=a
        }
        const b=steps++<35&&situation(P,v)
        const action=b&&decide(v,b,!driver)
        if(action){
          stats.actions.push([driver?'post':'pre',action.kind,action.type??action.skill??action.order??null])
          ctx.notify({round,stage:'cairn',action})
          return action
        }
        if(ended)return ended
        driver=base(v)
      }
    }}
  }
}
