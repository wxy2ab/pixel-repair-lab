// Evaluate a local deviation before committing to an exposed landing.
// Never issue two orders at once. Movement / combat on the actual board
// stays with the engine and the incumbent replans from the new view.
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {pressure,infer} from './mistvale-evolution-pressure.mjs'

function options(M,s,u){
  const out=[]
  for(const enemy of M.targets(s,u.id)){
    for(const [j] of M.stats(u).attacks.entries()){
      if(M.preview(s,u.id,enemy,j))out.push('attack/'+j+'/'+enemy)
    }
  }
  for(const k of M.abilities(u))for(const id of M.skillTargets(s,u.id,k))out.push(k+'/'+id)
  return out
}
function assess(M,s,id,model){
  const rows=pressure(M,s)
  let self,others=0,chief=0
  for(const {id:key,x} of rows){
    if(id!==key&&!x.near&&!x.chief)continue
    const p=infer(model,x)
    const risk=p.lost+.32*p.focus+.13*p.target+.05*p.ranged
    if(key===id)self={x,p,risk}
    else if(x.chief)chief=risk
    else others+=risk
  }
  return {...self,others,chief}
}
export function advantage(a,b){
  const x=a.x,y=b.x
  // A healthy front unit can take pressure for another unit. Never credit
  // a reduction in its own exposure as much as removing danger to its lord.
  const front=x.screen&&x.health>=.65
  const saved=a.risk-b.risk
  const displaced=b.others-a.others
  const lord=b.chief-a.chief
  const terrain=.0015*(y.evasion-x.evasion)+.015*Math.sign(y.cover-x.cover)
  const shelter=.03*Math.sign(y.screened-x.screened)+.02*Math.sign(y.recover-x.recover)
  const tempo=.035*(y.forward-x.forward)-.035*Math.max(0,y.gap-x.gap)-
    .075*Math.max(0,a.p.soon-b.p.soon)
  const value=(front?.72:1)*saved-.8*displaced-2*lord+terrain+shelter+tempo
  return {saved,displaced,lord,terrain,shelter,tempo,value}
}
export function reposition(M,live,order,model,budget){
  if(order?.kind!=='move'||order.z||live.round<3||live.round>32||live.side!==0)return null
  const s=M.v4Visible(live),id=order.id,d=M.distance
  const u=s.units.find(t=>t.id===id)
  if(!u||u.side||u.z||u.guard||u.transport||u.type==='leader'||u.acted||!u.mp)return null
  if(!s.units.some(t=>{
    if(!t.side||t.guard||t.transport||t.z||t.hp<=0||s.fog&&!M.explored(s,t))return false
    const r=M.stats(t)
    return d(t,order)<=r.mp+r.reach
  }))return null
  const map=M.mapOf(s),tile=p=>(map.layers?.[0]??map).tiles[p.y][p.x]
  const moves=landings(M,s,id,{root:true}).filter(p=>!p.hold&&!p.z&&!p.special&&tile(p)!=='w')
  const dest=moves.find(p=>p.x===order.x&&p.y===order.y)
  if(!dest)return null
  const other=moves.filter(p=>p!==dest&&d(p,dest)<=2&&p.cost<=dest.cost+1&&d(p,u)>=d(dest,u)-1)
  if(!other.length)return null
  budget.used++
  const intended=place(s,id,dest)
  const before=assess(M,intended,id,model)
  if(!before.x||!before.x.near||before.p.target<.25&&before.p.lost<.15&&before.p.focus<.12)return null
  const attacks=options(M,intended,u)
  const rank=p=>2*d(p,dest)+.1*p.cost-.2*M.groundPower(u,tile(p))
  let best=null
  for(const p of other.sort((a,b)=>rank(a)-rank(b)).slice(0,8)){
    const projected=place(s,id,p)
    if(attacks.length){
      const remain=options(M,projected,u)
      if(!attacks.every(t=>remain.includes(t)))continue
    }
    const after=assess(M,projected,id,model)
    if(!after.x||after.x.gap>before.x.gap+1||after.x.support<before.x.support-1)continue
    const gain=advantage(before,after)
    if(gain.lord>.04||gain.value<.095||gain.value<=(best?.gain.value??0))continue
    const action={kind:'move',id,x:p.x,y:p.y,z:0}
    const vector=t=>[t.p.target,t.p.focus,t.p.lost,t.p.ranged,t.p.soon,t.x.near,t.x.gap,t.x.support,
      t.x.forward,t.x.screened,t.x.recover,t.x.cover,t.x.evasion,t.chief,t.others]
    const r=before.x
    const x=[s.round,r.players,r.fog,r.city,r.leaders,r.army,r.foes,r.health,r.hp,r.screen,r.reach,r.power,
      r.heal,r.magic,r.fly,r.hero,attacks.length,d(p,dest),p.cost-dest.cost,...vector(before),...vector(after),
      ...Object.values(gain)]
    if(!x.every(Number.isFinite))throw Error('Invalid move features')
    best={action,x,before:before.p,after:after.p,gain}
  }
  return best
}
export function pilot(M,ctx,model,approve=()=>true){
  const budget={used:0}
  let closed=false
  return initial=>{
    if(closed||budget.used>=8||initial.round>32)return ctx.fallback(initial)
    let driver=ctx.fallback(initial)
    return {next(v=initial){
      driver??=ctx.fallback(v)
      const original=driver.next(v)
      if(closed||budget.used>=8)return original
      const t=reposition(M,v,original,model,budget)
      if(!t)return original
      closed=true
      if(!approve(t.x))return original
      driver=null
      ctx.notify?.({...t,round:v.round,stage:'pressure',opening:true,original})
      return t.action
    }}
  }
}
