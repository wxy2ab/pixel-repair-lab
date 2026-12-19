// Estimate what other parties could inflict even after successfully
// routing one army. The preview never reads their orders, funds or bags.
import {landings,begin,place} from './mistvale-evolution-contact-field.mjs'
import {driver} from './mistvale-evolution-inlet-crown-command.mjs'
const live=u=>!u.guard&&!u.transport&&!u.z&&u.hp>0
function exchanges(M,s,u,t,root){
  const stat=M.stats(u),out=[]
  if(u.acted||M.distance(u,t)>stat.reach+u.mp)return out
  for(const p of landings(M,s,u.id,{root})){
    const gap=M.distance(p,t)
    if(p.z||gap>stat.reach||!p.hold&&p.special)continue
    const v=p.hold?s:place(s,u.id,p)
    for(const [k,w] of stat.attacks.entries()){
      if(w.reach<gap)continue
      const f=M.preview(v,u.id,t.id,k)
      if(!f)continue
      const y=M.exchangeOdds(v.units.find(r=>r.id===u.id),t,f)
      out.push({id:u.id,x:p.x,y:p.y,target:t.id,damage:y.dealt,kill:y.kill,loss:y.loss})
    }
  }
  return out
}
function assign(options){
  const picked=[],units=new Set(),cells=new Set()
  for(const p of options.sort((a,b)=>b.damage-a.damage||b.kill-a.kill)){
    const key=p.x+','+p.y
    if(units.has(p.id)||cells.has(key))continue
    units.add(p.id);cells.add(key)
    picked.push(p)
  }
  return picked
}
export function reserveLeader(M,v,mark){
  const s=M.v4Visible(v),chief=s.units.find(t=>!t.side&&t.type==='leader')
  const target=s.units.find(t=>t.id===mark.target&&t.type==='leader'&&t.side)
  if(!chief||!target)throw Error('Missing public commander')
  const other=s.units.filter(u=>live(u)&&u.side&&u.side!==target.side&&(!s.fog||M.explored(s,u)))
  const harvest=other.flatMap(t=>exchanges(M,s,chief,t,true))
    .filter(y=>y.loss<.15).sort((a,b)=>b.kill-a.kill||b.damage-a.damage)[0]??null
  const routed={...s,units:s.units.filter(t=>t.side!==target.side)}
  const threats=[]
  for(const side of new Set(other.map(t=>t.side))){
    const next=begin(M,routed,side,s.round+Number(side+s.seat>=s.config.sides))
    const leader=next.units.find(u=>u.id===chief.id)
    const candidates=next.units.filter(t=>t.side===side&&live(t))
    threats.push(...assign(candidates.flatMap(t=>exchanges(M,next,t,leader,false))))
  }
  const pressure=threats.reduce((s,t)=>s+t.damage,0)
  const rank=M.stats(chief)
  const gap=chief.branch?null:Math.max(0,rank.xp-chief.xp)
  const growth=!!harvest&&harvest.kill>.1&&gap!==null&&gap<=12
  const thin=chief.hp<=.7*rank.hp
  const exposed=chief.gear!=='phoenix'&&pressure>=chief.hp&&threats.length>=2
  const hold=exposed&&(thin||growth)
  return {hp:chief.hp,max:rank.hp,gap,harvest,growth,threats,pressure,exposed,hold}
}
// A declined rush hands control back at the exact already-generated
// command. Preserve the same V13.12 driver for the remainder of the turn.
export function protect(M,ctx,base,record){
  let bypass=false,prior,notice,offer,chosen=false
  const rush=driver('rush')(M,{...ctx,notify:e=>{notice=e}},v=>(prior=base(v)),q=>{offer=q})
  return v=>{
    if(bypass)return base(v)
    const current=rush(v)
    return {next(live=v){
      if(bypass)return prior.next(live)
      notice=null
      const a=current.next(live)
      if(offer&&!chosen){
        const review=reserveLeader(M,live,offer.mark)
        chosen=true
        record({stage:'survival',review,round:live.round})
        if(review.hold){bypass=true;return offer.mark.prior}
        record(offer)
      }
      if(notice)ctx.notify(notice)
      return a
    }}
  }
}
