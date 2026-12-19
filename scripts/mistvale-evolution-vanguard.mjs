// A public proposal at the first affordable recruit before coordinated
// orders start. Re-evaluate the ordinary order too (including its cost).
import {entry,entryChoice} from './mistvale-evolution-entry-policy.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'

export function slotValue(r,a){
  const {front,fire,healer,urgent,hurt,n,reach,pace,delay}=a
  const screenNeed=Math.max(0,Math.ceil((n+1)/3)-front)
  const rangeNeed=Math.max(0,Math.ceil((n+1)/3)-fire)
  const extra=r.screen*(screenNeed?7:1)+r.ranged*(rangeNeed?6:1)+
    r.heal*(healer?0.25:1.25+Math.min(2,hurt)*.35)
  const ready=Math.max(0,Math.min(1,(delay+1-r.eta)/2))
  const mobile=.6*Math.min(3,r.mp-pace)+1.5*r.fly
  const firepower=r.power*(.38+.12*r.magic)+2.1*Math.min(3,r.reach)
  const durable=.22*r.hp+.12*urgent*r.hp+2.5*r.screen*reach
  const cost=.48*r.cost+4*r.stranded+1.5*(1-r.refill)
  return (extra+firepower+durable)*(.65+.35*ready)+mobile-cost
}
export function roster(M,v,order){
  if(order?.kind!=='recruit'||v.round>7)return null
  const s=M.v4Visible(v)
  if(s.side!==0||s.phase!=='playing'||s.fog&&!M.explored(s,order))return null
  const rules=M.mapOf(s).rules
  const trait=u=>{
    const r=M.stats(u)
    return {hp:r.hp,mp:r.mp,reach:r.reach,heal:r.heal??0,fly:+!!r.mobility?.fly,
      screen:+['line','armor'].includes(M.formation(u)),ranged:+(r.reach>=3),
      magic:+r.attacks.some(w=>w.magic),power:Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))}
  }
  const alive=s.units.filter(u=>u.hp>0&&!u.guard&&(!u.side||!s.fog||M.explored(s,u)))
  const allies=alive.filter(u=>!u.side),foes=alive.filter(u=>u.side>0)
  const units=allies.filter(u=>u.type!=='leader')
  const count=(xs,f)=>xs.reduce((n,t)=>n+Number(f(t)),0)
  const n=units.length,ours=units.map(trait),enemies=foes.map(trait)
  const front=count(ours,t=>t.screen),fire=count(ours,t=>t.ranged),healer=count(ours,t=>t.heal>0)
  const hurt=count(units,u=>u.hp<.75*M.stats(u).hp)
  const pace=ours.map(t=>t.mp).sort((a,b)=>a-b)[Math.floor(n/2)]??5
  // In fog stop at the visible friendly line. Never read a concealed
  // enemy, or rely on a map seed to infer an unseen encounter.
  const forward=units.map(u=>M.distance(u,order)).sort((a,b)=>b-a)[Math.min(1,Math.max(0,n-1))]??0
  const gap=Math.min(60,...foes.map(u=>M.distance(u,order)-M.stats(u).reach))
  const approach=Math.min(6,...foes.map(u=>M.distance(u,order)/Math.max(1,M.stats(u).mp)))
  const reach=+foes.some(u=>M.stats(u).attacks.some(w=>w.reach>=2&&!w.magic))
  const urgent=+(approach<2||gap<6)
  const delay=Math.max(1,Math.min(5,Math.ceil(approach/2)))
  const contact=foes.length?Math.max(forward,Math.ceil(gap/2)):forward
  const situation={front,fire,healer,urgent,hurt,n,reach,pace,delay}
  const gold=s.gold[0],stock=s.eco?M.ecoStock(s,0):null
  const supplement=s.eco?M.economy.recipes.tailwind.cost:null
  const types=M.recruitTypes(s).map(type=>{
    const u=M.twilightUnit(s,{side:0,type,branch:0})
    return {type,...trait(u),cost:M.stats(u).cost}
  })
  const cheapest=Math.min(...types.map(t=>t.cost))
  const choices=types.filter(t=>t.cost<=gold).map(t=>{
    const left=gold-t.cost
    const refill=!supplement||Object.entries(supplement).every(([k,v])=>(k==='gold'?left:stock[k]??0)>=v)
    const r={...t,left,stranded:+(left<cheapest),refill:+refill,
      eta:Math.ceil(Math.max(0,contact-t.reach)/Math.max(1,t.mp))}
    return {...r,score:slotValue(r,situation)}
  })
  const before=choices.find(t=>t.type===order.type)
  const after=choices.filter(t=>t!==before).sort((a,b)=>b.score-a.score)[0]
  if(!before||!after)return null
  const vector=t=>[t.hp,t.mp,t.reach,t.power,t.heal,t.fly,t.screen,t.ranged,t.magic,t.cost,
    t.left,t.stranded,t.refill,t.eta,t.score]
  const left=vector(before),right=vector(after)
  const x=[s.round,s.gold.length,+!!s.fog,+!!rules.city,+(rules.victory==='leaders'),
    +!!M.townLimits(s).actions,gold,cheapest,choices.length,n,front,fire,healer,hurt,pace,
    forward,foes.length,gap,approach,reach,urgent,delay,contact,count(enemies,t=>t.screen),
    count(enemies,t=>t.magic),count(enemies,t=>t.ranged),count(allies,t=>t.hp),count(foes,t=>t.hp),
    ...left,...right,...right.map((t,j)=>t-left[j])]
  if(!x.every(Number.isFinite))throw Error('Invalid roster values')
  return {x,before,after,action:{...order,type:after.type}}
}

export function approval(model,x){
  const [net,,harm]=value(model.forest,x)
  return 2*net-1-model.caution*harm>model.margin
}
// Keep exactly the incumbent timing policy after the purchase. Once its
// first tactical action is made, no further opening changes are possible.
export function vanguard(M,ctx,model,brain,gate,approve){
  let closed=false,edited=false
  const fallback=initial=>{
    if(closed||initial.round>7)return ctx.fallback(initial)
    let driver=ctx.fallback(initial)
    return {next(v=initial){
      driver??=ctx.fallback(v)
      const order=driver.next(v)
      if(closed||order?.kind!=='recruit')return order
      const proposal=roster(M,v,order)
      if(!proposal)return order
      closed=true
      if(!approve(proposal.x))return order
      edited=true
      driver=null
      ctx.notify?.({...proposal,original:order,round:v.round,opening:true,stage:'vanguard'})
      return proposal.action
    }}
  }
  return entry(M,{...ctx,fallback,notify:t=>{
    closed=true
    ctx.notify?.(edited?{...t,opening:false}:t)
  }},model,brain,x=>entryChoice(x,gate))
}
