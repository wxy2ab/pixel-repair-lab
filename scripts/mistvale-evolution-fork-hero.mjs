// v is the acting player's public view, including disabled shop entries.
// Suggest exactly one purchase. The driver must replan after it is executed.
export function hero(M,v,a){
  if(!v?.eco||v.phase!=='playing'||v.side!==0)return null
  const hire=a?.kind==='recruit'
  if(!hire&&a?.kind!=='hireHero')return null
  if(!v.eco.sites.some(b=>b?.side===0&&b.type==='hall'))return null
  // The shop also builds previews of rolled traits. Keep its public gates
  // and discounted prices, but rank only the unrolled unit and its fixed art.
  const s=Object.create(v,{seed:{value:0}})
  const cells=M.recruitCells(s).filter(p=>!s.fog||M.explored(s,p))
  const cell=p=>p&&cells.find(c=>c.x===p.x&&c.y===p.y&&(c.z??0)===(p.z??c.z??0))
  if(!cells.length||hire&&!cell(a))return null
  const gold=s.gold[0],stock=s.eco.stocks[0]
  const troop=type=>M.twilightUnit(s,{side:0,type,branch:0})
  const army=M.recruitTypes(s).map(type=>({type,cost:{gold:M.stats(troop(type)).cost}}))
    .filter(p=>p.cost.gold<=gold)
  const offers=M.heroOffers(s).filter(o=>!o.reason&&!o.hired&&cell(o.cell))
  const original=hire?army.find(p=>p.type===a.type):offers.find(o=>o.id===a.hero)
  if(!original)return null

  const front=u=>['line','armor'].includes(M.formation(u))
  const own=s.units.filter(u=>u.side===0&&u.hp>0&&u.type!=='leader')
  const screens=own.filter(front).length
  const shooters=own.filter(u=>M.baseRank(u).reach>=3).length
  const needsGuard=screens*3<own.length||!screens
  const needsRange=shooters*3<own.length||!shooters
  const needsHeal=!own.some(u=>M.baseRank(u).heal>0)
  let best=null
  for(const {id,type,cost} of hire?offers:army){
    const u=troop(type),r=M.baseRank(u),guard=front(u),ranged=r.reach>=3
    // A hero art is tied to both ID and unit type. It only affects future
    // turns, because a fresh hire enters the field with its action spent.
    const art=hire&&M.skills['art_'+id]
    const skill=art&&art.art===id&&art.type===type?art:null
    const sp=skill?M.skillCost(skill.id):0
    const power=Math.max(...r.attacks.map(w=>w.damage*w.strikes))
    const fire=power+10*(r.reach-1)+r.mp*2+(r.mobility?.fly?6:0)
    const coverage=(guard&&needsGuard?30:0)+(ranged&&needsRange?22:0)
    const healing=(r.heal??0)*(needsHeal?4:1)
    const ability=skill?(Math.abs(skill.power)+3*skill.reach)*2/(1+sp):0
    // Last units of a construction material cost extra. This is only a
    // ranking heuristic. The engine charges the unmodified shop price.
    let price=cost.gold
    for(const [k,n] of Object.entries(cost))if(k!=='gold')price+=n*(1+n/stock[k])
    const score=(fire+.65*r.hp+coverage+healing+ability)/(price+8)
    // When switching to regular troops, prefer an actual screen or a
    // long-range attacker over a cheap unit that provides neither.
    const priority=hire||guard||ranged?1:0
    if(best&&(priority<best.priority||priority===best.priority&&score<=best.score))continue
    const action=hire?{kind:'hireHero',hero:id}:{kind:'recruit',type,...cell(original.cell)}
    const features={direction:action.kind,type,gold,cost:{...cost},originalCost:{...original.cost},
      reserve:gold-cost.gold,saving:original.cost.gold-cost.gold,guard,ranged,screens,shooters,
      power,reach:r.reach,heal:r.heal??0,art:skill?.id??null,sp,score}
    best={priority,score,action,features}
  }
  return best?{action:best.action,features:best.features}:null
}
