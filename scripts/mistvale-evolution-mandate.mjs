// One reproducible trade-off on a shared prefix. Both purchases must be
// possible right now. Never inspect a rolled hero or an opponent's purse.
export function tender(M,live,order){
  if(!['hireHero','recruit'].includes(order?.kind)||live.round<3||live.round>16)return null
  const s=M.v4Visible(live)
  if(s.side!==0||s.phase!=='playing'||!s.eco)return null
  const cell=M.recruitCells(s)[0]
  if(!cell||s.fog&&!M.explored(s,cell))return null
  const offers=M.heroOffers(Object.create(s,{seed:{value:0}})).filter(t=>!t.reason)
  if(!offers.length)return null
  const map=M.mapOf(s),stock=M.ecoStock(s,0),E=M.economy
  const materials=['wood','stone','metal','gem','crystal']
  const prices=materials.map(k=>E.prices(s,k).sell)
  const units=s.units.filter(u=>u.hp>0&&!u.guard&&(!u.side||!s.fog||M.explored(s,u)))
  const ours=units.filter(u=>!u.side),foes=units.filter(u=>u.side>0)
  const n=(ts,f)=>ts.reduce((sum,u)=>sum+Number(f(u)),0)
  const screen=u=>['armor','line'].includes(M.formation(u))
  const composition=list=>[list.length,n(list,u=>u.hp),n(list,screen),
    n(list,u=>M.stats(u).reach>=3),n(list,u=>M.stats(u).heal>0),
    n(list,u=>M.stats(u).mp>=7),n(list,u=>!!u.hero),n(list,u=>M.stats(u).attacks.some(w=>w.magic))]
  const own=composition(ours),enemy=composition(foes)
  const gaps=foes.map(t=>M.distance(t,cell)-M.stats(t).reach-M.stats(t).mp)
  const nearest=Math.min(60,...gaps)
  const risk=gaps.filter(d=>d<=0).length
  const hurt=n(ours,u=>u.hp<M.stats(u).hp*.75)
  const recipe=E.recipes.tailwind.cost
  function price(cost){
    const rest=materials.map(k=>(stock[k]??0)-(cost[k]??0))
    const value=materials.reduce((v,k,i)=>v+prices[i]*(cost[k]??0),cost.gold??0)
    const remaining=s.gold[0]-(cost.gold??0)
    const refill=remaining>=(recipe.gold??0)&&materials.every((k,j)=>rest[j]>=(recipe[k]??0))
    return [value,cost.gold??0,remaining,+refill,...rest]
  }
  function assess(type,cost,action){
    const unit=M.twilightUnit(s,{side:0,type,branch:0})
    const r=M.baseRank(unit),power=Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
    const form=[r.hp,r.mp,r.reach,power,r.heal??0,+screen(unit),+!!r.mobility?.fly,
      +r.attacks.some(w=>w.magic)]
    const funds=price(cost)
    const score=.19*form[0]+.72*form[1]+(own[3]*3<own[0]?3:1.65)*form[2]+.55*power+
      (own[4]?1:2+Math.min(2,hurt/2))*form[4]+
      (own[2]*3<own[0]||risk?6:1)*form[5]+2*form[6]+(enemy[2]>enemy[7]?3:1)*form[7]-
      .32*funds[0]+1.5*funds[3]
    return {type,action,cost,form,funds,score}
  }
  const heroes=offers.map(o=>assess(o.type,o.cost,{kind:'hireHero',hero:o.id}))
  const army=[]
  for(const type of M.recruitTypes(s)){
    const gold=M.stats(M.twilightUnit(s,{side:0,type,branch:0})).cost
    if(gold<=s.gold[0])army.push(assess(type,{gold},{kind:'recruit',type,x:cell.x,y:cell.y,z:cell.z??0}))
  }
  const hire=order.kind==='hireHero'
  const before=hire?heroes.find(t=>t.action.hero===order.hero):army.find(t=>t.type===order.type)
  const after=(hire?army:heroes).sort((a,b)=>b.score-a.score)[0]
  if(!before||!after)return null
  const x=[+hire,s.round,s.gold.length,+!!s.fog,+!!map.rules.city,+(map.rules.victory==='leaders'),
    +!!M.townLimits(s).actions,ours.find(u=>u.type==='leader')?.hp??0,s.gold[0],hurt,risk,nearest,
    ...own,...enemy,heroes.length,army.length,s.bag?.tailwind??0,s.bag?.skyhorn??0,
    before.score,after.score,after.score-before.score,...before.form,...after.form,...before.funds,...after.funds]
  if(!x.every(Number.isFinite))throw Error('Non-finite public purchase feature')
  return {x,before:{...before,action:order},after}
}

// The incumbent may have queued further orders. After a real change
// discard those orders and plan from the new balance and occupied cell.
export function mandate(M,ctx,choose){
  let decided=false
  return live=>{
    let driver=ctx.fallback(live)
    if(decided||live.round<3||live.round>16)return driver
    return {next(v=live){
      driver??=ctx.fallback(v)
      const order=driver.next(v)
      if(decided)return order
      const quote=tender(M,v,order)
      if(!quote)return order
      decided=true
      if(!choose(quote.x))return order
      const action=quote.after.action
      ctx.notify?.({round:v.round,stage:action.kind,action,opening:true,...quote})
      driver=null
      return action
    }}
  }
}
