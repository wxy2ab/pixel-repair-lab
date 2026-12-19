// The trainer edits an ordered program of early purchases. Each purchase
// is checked against a public shop before being issued. No future balance,
// enemy inventory, generated hero bonuses, or combat stream enters the player.
const materials=['wood','stone','metal','gem','crystal']
const known=(M,s,p)=>!!p&&(!s.fog||M.explored(s,p))

export function identity(a){
  const {kind,hero,op,type,index,branch,x,y,z=0}=a
  return JSON.stringify([kind,hero,op,type,index,branch,x,y,z])
}
export function menu(M,v,requested){
  const s=M.v4Visible(v)
  if(s.phase!=='playing'||s.side||!s.eco)return []
  const E=M.economy,stock={...M.ecoStock(s,0)},gold=s.gold[0]
  const army=s.units.filter(u=>!u.side&&u.hp>0&&!u.guard)
  const lord=army.find(u=>u.type==='leader')
  if(!lord)return []
  const prices=Object.fromEntries(materials.map(k=>[k,E.prices(s,k).sell]))
  const shortage=k=>stock[k]<3
  const cash=values=>materials.reduce((n,k)=>n+(values[k]??0)*Math.min(prices[k],3),
    values.gold??0)
  const rows=[]
  const add=(action,bill,features)=>{
    if((bill.gold??0)>gold||materials.some(k=>(bill[k]??0)>stock[k]))return
    const reserve=gold-(bill.gold??0)
    const price=cash(bill)
    const inputs={...features,price,reserve}
    if(!Object.values(inputs).every(Number.isFinite))throw Error('Bad lineage menu')
    rows.push({action,bill:{gold:0,...bill},gold,stock,reserve,features:inputs})
  }
  function project(action){
    const q=E.quote(s,action)
    if(!q)return
    let rank,prior,bonus=0
    if(q.capital){
      if(!known(M,s,E.keep(s,0)))return
      rank=M.capitalPaths[action.type].stages[q.capital.level-2]
      if(q.capital.level>2)prior=E.capitalRank(s,0)
      bonus=rank.bonus.guard*.6+rank.bonus.damage+rank.bonus.healing*2
    }else{
      if(!known(M,s,q.p))return
      rank=E.rankOf(q.site)
      if(s.eco.sites[q.index])prior=E.rankOf(s.eco.sites[q.index])
    }
    const flow=k=>(rank.output[k]??0)-(prior?.output[k]??0)
    const margin=materials.reduce((total,k)=>total+flow(k)*(shortage(k)?1.4:.45),0)
    add(action,q.cost,{yieldGold:flow('gold'),yieldMaterials:margin,bonus,
      founding:+(action.op==='build'),capital:+!!q.capital,market:+(action.type==='market'),
      hall:+(action.type==='hall')})
  }
  for(const type of Object.keys(M.capitalPaths))project({kind:'economy',op:'capital',type})
  for(const type of ['market','hall','academy','quarry','mill','forge','sanctum']){
    const index=E.plotIndex(s,type)
    if(index<0)continue
    const b=s.eco.sites[index]
    if(!b)project({kind:'economy',op:'build',type})
    else if(!b.side)for(const branch of b.branch?[b.branch]:[1,2])
      project({kind:'economy',op:'upgrade',type,index,branch})
  }
  const cell=M.recruitCells(s).find(p=>known(M,s,p)&&(requested?.kind!=='recruit'||
    p.x===requested.x&&p.y===requested.y&&(p.z??0)===(requested.z??0)))
  if(cell){
    const core=army.filter(u=>u!==lord),n=Math.max(1,core.length)
    const front=u=>['armor','line'].includes(M.formation(u))
    const shortage=(f,ratio)=>Math.max(0,n*ratio-core.filter(f).length)
    const shieldGap=shortage(front,.32),healGap=shortage(u=>M.stats(u).heal>0,.14)
    const rangedGap=shortage(u=>M.stats(u).reach>=3,.32)
    const pressure=s.units.filter(u=>u.side&&u.hp>0&&M.distance(u,lord)<=M.stats(u).reach+M.stats(u).mp).length
    function enlist(type,action,bill){
      const unit=M.twilightUnit(s,{type,side:0,branch:0})
      const hero=+(action.kind==='hireHero')
      const r=hero?M.baseRank(unit):M.stats(unit)
      const {hp,mp,reach,heal=0}=r
      const shield=+front(unit),fast=+(mp>=7||r.mobility?.fly||false)
      const magic=+r.attacks.some(a=>a.magic)
      const power=Math.max(...r.attacks.map(a=>a.strikes*a.damage))
      const gaps=shield*(shieldGap+Math.min(2,pressure))+(heal?healGap:0)+(reach>=3?rangedGap:0)
      const copies=core.filter(u=>u.type===type).length
      add(action,bill,{hero,hp,mp,reach,heal,power,shield,fast,magic,gaps,copies})
    }
    for(const type of M.recruitTypes(s)){
      const {x,y,z=0}=cell
      const {cost}=M.stats(M.twilightUnit(s,{side:0,type,x,y,z}))
      enlist(type,{kind:'recruit',type,x,y,z},{gold:cost})
    }
    if(s.eco.sites.some(b=>b?.type==='hall'&&!b.side)){
      for(const {id,type,cost,cell:spot,reason} of M.heroOffers(Object.create(s,{seed:{value:0}})))
        if(!reason&&known(M,s,spot))enlist(type,{kind:'hireHero',hero:id},cost)
    }
  }
  return rows
}
export const phases=['growth','squad','heroes']
export function score(option,phase){
  const x=option.features
  if(option.action.kind==='economy'){
    const income=2*x.yieldGold+x.yieldMaterials
    const entry=x.capital*3+x.market*4+x.bonus
    const town=income+entry-.36*x.price
    return phase==='growth'?40+town:town+(phase==='heroes'?x.hall*12:x.hall*2)
  }
  const power=.14*x.hp+1.8*x.reach+.2*x.mp+.33*x.power-.42*x.price
  const shift=phase==='heroes'?x.hero*32+x.fast*4+x.magic*3+Math.min(4,x.heal):
    (1-x.hero)*18+2*x.gaps+x.shield*2.7+Math.min(5,x.heal)+x.reach*2
  return power+(phase==='growth'?0:shift)-x.copies*.75
}

// The only inherited information used by the live driver is a sequence
// of own turn numbers and ordinary, already observed public orders.
export function driver(M,ctx,program){
  let cursor=0
  return v=>{
    let ordinary
    return {next(s=v){
      const candidate=program[cursor]
      if(candidate&&candidate.round===s.round){
        const {action,round}=candidate
        const quote=menu(M,s,action).find(p=>identity(p.action)===identity(action))
        if(!quote)throw Error('Invalid inherited order '+JSON.stringify(action))
        cursor++
        ctx.notify({round,stage:'lineage-'+(action.op??action.kind),action,
          bill:quote.bill,gold:quote.gold,reserve:quote.reserve,stock:quote.stock})
        return action
      }
      if(candidate&&candidate.round<s.round)throw Error('Missed lineage slot')
      ordinary??=ctx.fallback(s)
      return ordinary.next(s)
    }}
  }
}
