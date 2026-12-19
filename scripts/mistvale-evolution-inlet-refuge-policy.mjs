// Commander safety for open leader games. The opponent may
// cover several movement budgets with items. Its bag is never inspected.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
const active=u=>!!u.hp&&!u.z&&!u.transport&&!u.guard
const wall=(M,u)=>['line','armor'].includes(M.formation(u))
const pt=p=>({x:p.x,y:p.y,z:0})
const cell=p=>p.x+'/'+p.y
const fixed=n=>+n.toFixed(5)
const mv=(u,p)=>({kind:'move',id:u.id,...pt(p)})
export const styles=['keep','travel','escort']

export function context(M,v){
  if(v.config.victory!=='leaders'||v.config.townLimits?.actions||v.side!==0||
    v.phase!=='playing'||v.round<5||v.round>10)return
  const s=M.v4Visible(v),f=publicField(M,s),us=s.units.filter(u=>active(u)&&f.safe(u))
  const lord=us.find(t=>!t.side&&t.type==='leader')
  if(!lord)return
  const allies=us.filter(t=>!t.side&&t!==lord)
  const threats=us.filter(t=>t.side&&t.type!=='leader').map(u=>{
    const r=M.stats(u),power=Math.max(1,...r.attacks.map(w=>w.damage*w.strikes))
    return {u,reach:r.reach,budget:Math.max(1,r.mp),power}
  })
  const home=M.mapOf(s).spawns.find(t=>!t.side&&t.type==='leader')
  const mid={x:Math.floor(f.tiles[0].length/2),y:Math.floor(f.tiles.length/2),z:0}
  return {s,lord,f,allies,threats,home,mid}
}
// Cost in movement refills the attacker would need, even after coming
// into range. Penalize open direct lanes, especially adjacent landing cells.
// Unknown terrain is not treated as a guaranteed barrier.
export function risk(M,b,p,allies=b.allies){
  const {s,f,lord,threats,home,mid}=b,d=M.distance,t={...lord,...pt(p)}
  const guards=allies.filter(u=>d(u,t)===1&&wall(M,u))
  const heal=allies.some(u=>d(t,u)===1&&M.stats(u).heal>0)
  const fort=f.tiles[p.y][p.x]==='k',evade=Math.min(45,M.evasion(s,t))
  const occupied=new Set(allies.map(cell))
  const lanes=[],rays=s.fog?f.tiles.map((r,y)=>Array.from(r,(k,x)=>k==='m'&&!M.explored(s,{x,y,z:0})?'.':k).join('')):f.tiles
  for(let x=t.x-3;x<=t.x+3;x++)for(let y=t.y-3;y<=t.y+3;y++){
    const q={x,y,z:0},range=d(t,q)
    if(!range||range>3||!f.tiles[y]?.[x]||occupied.has(cell(q)))continue
    const safe=f.safe(q)
    if(safe&&f.tiles[y][x]==='m')continue
    if(!M.sight(s,q,t,rays))continue
    const shield=guards.some(u=>M.canScreen(q,t,u))
    const height=+(safe&&range>1&&f.tiles[y][x]==='h'&&f.tiles[t.y][t.x]!=='h')
    lanes.push({q,range,shield,height})
  }
  const attackers=threats.map(({u,power,reach,budget})=>{
    let best=0
    for(const {q,range,shield,height} of lanes){
      if(range>reach)continue
      const legs=d(u,q)/budget
      const value=(1-.12*(range-1)+.12*height-.20*shield)*power/(1+.35*Math.max(0,legs-1))
      best=Math.max(best,value)
    }
    return best
  }).sort((a,b)=>b-a)
  const cone=lanes.reduce((n,e)=>n+(.5**(e.range-1))*(e.shield?.70:1),0)
  const force=(attackers[0]??0)+.5*(attackers[1]??0)+.23*(attackers[2]??0)
  const gap=Math.min(30,...threats.map(e=>d(t,e.u)-e.reach))
  const detour=home&&s.fog?Math.min(10,d(mid,t)+d(t,home)-d(mid,home)):0
  const danger=force*(1-evade*.01)*(fort?.80:1)
  const cover=3*guards.length+2*heal+evade*.19+4*fort-1.3*cone
  const radius=home?Math.min(12,d(t,home)):0
  const flight=.7*gap+.55*detour+.5*d(mid,t)
  return {danger:fixed(danger),cone:fixed(cone),evade,fort,guards:guards.length,heal,
    gap,detour,radius,cover:fixed(cover),flight:fixed(flight)}
}
export function value(r,style){
  if(style==='travel')return .45*r.cover-r.danger+1.7*r.flight+3.2*r.radius
  return r.cover-r.danger+(style==='escort'?.65:.15)*r.flight
}
function rescue(M,b,style){
  const {s,lord,f}=b
  if(lord.acted||!lord.mp||style==='keep')return
  const before=risk(M,b,lord)
  let top=null,threshold=1.2+(before.fort&&style!=='travel'?Math.min(5,M.recruitCells(s).length):0)
  for(const p of landings(M,s,lord.id,{root:true})){
    if(p.hold||p.z||p.special||!f.safe(p)||!p.path.every(f.safe))continue
    const after=risk(M,b,p)
    const benefit=value(after,style)-value(before,style)-.08*p.cost
    if(benefit>threshold){
      top={action:mv(lord,p),before,after,benefit:fixed(benefit)}
      threshold=benefit
    }
  }
  return top
}
function escort(M,b,buy){
  const {s,lord,allies,f}=b,before=risk(M,b,lord)
  const prior=value(before,'keep'),d=M.distance
  let top,threshold=1
  function consider(g,a,price){
    const after=risk(M,b,lord,[...allies.filter(t=>t.id!==g.id),g])
    const benefit=value(after,'keep')-prior-price
    if(benefit>threshold){top={action:a,before,after,benefit:fixed(benefit)};threshold=benefit}
  }
  for(const u of allies){
    if(u.acted||!u.mp||d(lord,u)>u.mp+1||d(lord,u)===1)continue
    for(const p of landings(M,s,u.id,{root:true})){
      if(p.hold||p.special||d(lord,p)!==1||!f.safe(p)||!p.path.every(f.safe))continue
      consider({...u,...pt(p)},mv(u,p),.05*p.cost)
    }
  }
  if(buy&&before.fort&&before.guards<3){
    const ranks=M.recruitTypes(s).map(type=>M.twilightUnit(s,{type,side:0}))
      .filter(u=>wall(M,u)).map(u=>({u,r:M.stats(u)})).sort((a,z)=>a.r.cost-z.r.cost)
    if(ranks.length){
      const {u,r}=ranks[0]
      for(const p of M.recruitCells(s)){
        if(!f.safe(p))continue
        const a=M.v11Orders.pay(s,{kind:'recruit',type:u.type,...pt(p)},{gold:r.cost},45)
        if(a)consider({...u,hp:r.hp,...pt(p)},a,.10*r.cost)
      }
    }
  }
  return top
}
export function next(M,v,style,state){
  const b=context(M,v)
  if(!b)return
  if(!state.moved){
    state.moved=true
    const go=rescue(M,b,style)
    if(go)return go
  }
  if(style!=='travel'&&state.escorts<2&&state.sales<6){
    const q=escort(M,b,!state.paid)
    if(q){
      if(q.action.kind==='economy')state.sales++
      else{
        state.escorts++
        if(q.action.kind==='recruit')state.paid=true
      }
      return q
    }
  }
}
export function player(style){
  if(!styles.includes(style))throw Error('Unknown defense style')
  return (M,ctx,base)=>initial=>{
    let turn
    const state={escorts:0,sales:0},opening=style==='keep'&&initial.round===5
    let end
    return {next(v=initial){
      // Reserve a defender before discretionary spending, while the keep
      // is still occupied. Stop as soon as recruitment has actually landed.
      if(!turn&&opening&&!state.paid&&state.sales<6){
        const b=context(M,v)
        if(b&&b.f.tiles[b.lord.y][b.lord.x]==='k'){
          const q=escort(M,b,true)
          if(q&&['recruit','economy'].includes(q.action.kind)){
            if(q.action.kind==='recruit')state.paid=true
            else state.sales++
            ctx.notify({stage:'refuge',why:style,round:v.round,...q})
            return q.action
          }
        }
      }
      turn??=base(v)
      const a=end??turn.next(v)
      if(a.kind!=='end')return a
      end=a
      const q=next(M,v,style,state)
      if(!q)return end
      ctx.notify({stage:'refuge',why:style,round:v.round,...q})
      return q.action
    }}
  }
}
