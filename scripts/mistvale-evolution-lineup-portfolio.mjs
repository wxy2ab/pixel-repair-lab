// Receding-horizon recruitment. A second formation slot is a budget
// forecast, never an order. Price and place every actual unit afresh.
import {roster} from './mistvale-evolution-lineup-policy.mjs'
import {forecast} from './mistvale-evolution-lineup-model.mjs'

const known=(M,s,p)=>!!p&&(!s.fog||M.explored(s,p))
const values=['gold','wood','stone','metal','gem','crystal']
const loc=p=>[p.x,p.y,p.z??0].join('/')
const ok=(funds,a,b={})=>values.every(k=>(funds[k]??0)>=(a[k]??0)+(b[k]??0))
export function screen(M,u){
  return u.type!=='leader'&&['line','armor'].includes(M.formation(u))
}
export function scorePair(a,b){
  const complement=(guard,back)=>guard.shield&&
    (back.heal||back.reach>=3||back.magic)?8+Math.min(5,back.heal):0
  return a.score+b.score+Math.max(complement(a,b),complement(b,a))-
    (a.type===b.type?7:0)-(a.heal&&b.heal?9:0)
}
export function pick(items,funds,two=true){
  let best,score=-Infinity
  for(const a of items){
    if(!ok(funds,a.bill))continue
    if(a.score>score){score=a.score;best={a}}
    if(!two)continue
    for(const b of items){
      if(a===b||a.cell===b.cell||!ok(funds,a.bill,b.bill))continue
      const value=scorePair(a,b)
      if(value>score||value===score&&a.score>best.a.score){
        score=value
        best={a,b}
      }
    }
  }
  return best&&{...best,score}
}
export function roll(M,s,allowHall,two,preferred=null){
  const available=M.recruitCells(s).filter(p=>known(M,s,p))
  if(!available.length||M.atCapacity?.(s))return
  const E=M.economy,gold=s.gold[0],stock=M.ecoStock(s,0),funds={gold,...stock}
  const own=s.units.filter(u=>!u.side&&u.hp>0&&!u.guard)
  const guards=own.filter(u=>screen(M,u))
  const healers=own.filter(u=>M.stats(u).heal>0)
  const arrows=s.units.filter(u=>u.side&&u.hp>0&&M.stats(u).attacks.some(w=>!w.magic&&w.reach>=2))
  if(allowHall&&!s.eco.sites.some(b=>b?.type==='hall'&&!b.side)&&gold>=14){
    const action={kind:'economy',op:'build',type:'hall'}
    const q=E.quote(s,action)
    if(q&&known(M,s,q.p))return {role:'hall',bill:{gold:0,...q.cost},action}
  }
  const stockValue=Object.fromEntries(values.slice(1).map(k=>[k,E.prices(s,k).sell]))
  const items=[]
  function offer(type,action,price,cell){
    const bill={gold:0,...price}
    if(!ok(funds,bill))return
    const hero=action.kind==='hireHero'
    const unit=M.twilightUnit(s,{type,side:0,branch:0,x:cell.x,y:cell.y,z:cell.z??0})
    const r=hero?M.baseRank(unit):M.stats(unit)
    const {hp,reach,mp,heal=0,attacks}=r
    const shield=screen(M,unit),guard={...unit,hp}
    const cover=shield?own.filter(ally=>arrows.some(foe=>
      M.canScreen(foe,ally,guard)&&M.stats(foe).attacks.some(w=>!w.magic&&w.reach>=2&&
        M.inReach(s,foe,ally,w.reach))&&!guards.some(g=>M.canScreen(foe,ally,g)))).length:0
    const magic=attacks.some(w=>w.magic),power=Math.max(0,...attacks.map(w=>w.strikes*w.damage))
    const value=values.slice(1).reduce((n,k)=>n+(bill[k]??0)*stockValue[k],bill.gold)
    const role=shield?'screen':heal?'heal':reach>=3?'reach':magic?'magic':'pace'
    const score=hp*.12+mp*.8+power*.4+reach*2+Number(magic)*2+
      Number(shield)*(guards.length*4<own.length?9:1)+heal*(healers.length*6<own.length?1.8:.4)+
      12*cover+Number(hero)*6+(r.mobility?.fly?2:0)-.32*value-
      2*own.filter(u=>u.type===type).length
    if(!Number.isFinite(score))throw Error('Non-finite roster score')
    items.push({type,role,shield,cover,heal,reach,magic,bill,cell:loc(cell),score,action})
  }
  for(const cell of available)for(const type of M.recruitTypes(s)){
    const {x,y,z=0}=cell
    const unit=M.twilightUnit(s,{type,side:0,branch:0,x,y,z})
    offer(type,{kind:'recruit',type,x,y,z},{gold:M.stats(unit).cost},cell)
  }
  if(allowHall&&s.eco.sites.some(b=>b?.type==='hall'&&!b.side))
    for(const {id,type,cost,cell,reason} of M.heroOffers(Object.create(s,{seed:{value:0}})))
      if(!reason&&known(M,s,cell))offer(type,{kind:'hireHero',hero:id},cost,cell)
  // Keep the promised partner only if the new live quote still permits
  // that exact unit and cell. No projected cost reaches the simulator.
  const selected=preferred&&items.find(p=>p.type===preferred.type&&p.cell===preferred.cell&&
    p.action.kind===preferred.action.kind&&p.action.hero===preferred.action.hero)
  if(selected)return {...selected,partner:null,combined:selected.score,honored:true}
  const cap=M.mapOf(s).fieldCap
  const choice=pick(items,funds,two&&(!cap||s.units.filter(u=>!u.side).length+1<cap))
  if(!choice)return
  const {a,b,score}=choice
  return {...a,partner:b??null,combined:score,honored:preferred?false:null}
}

export function portfolio(M,{fallback,notify},model){
  let horizon=0,bought=0,context,estimate
  return first=>{
    if(!first.eco||horizon>=5||bought>=5)return fallback(first)
    if(!context){
      context=roster(M,M.v4Visible(first)).x
      estimate=forecast(model,context)
    }
    let allowance=Math.min(5-bought,horizon===0?2:1)
    horizon++
    let driver,built=false,preferred=null
    return {next(v=first){
      if(!driver&&allowance){
        const s=M.v4Visible(v),plan=roll(M,s,estimate>0,allowance>1,preferred)
        if(plan&&(plan.role!=='hall'||!built)){
          if(plan.role==='hall')built=true
          else{bought++;allowance--;preferred=plan.partner}
          notify?.({round:v.round,stage:'portfolio-'+plan.role,opening:true,turn:horizon,
            context,estimate,gold:s.gold[0],stock:M.ecoStock(s,0),
            reserve:s.gold[0]-plan.bill.gold,...plan})
          return plan.action
        }
      }
      driver??=fallback(v)
      return driver.next(v)
    }}
  }
}
