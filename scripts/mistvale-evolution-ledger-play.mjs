// One payment decision per player. No seed, opponent purse, archive id,
// cut offset, or result belongs to the player. Reprice from the live view.
import {truce} from './mistvale-evolution-truce-play.mjs'

export const names=['draft','save','supply']
export const eligible=(round,a)=>round>=4&&['recruit','hireHero'].includes(a.kind)
const zero={gold:0,wood:0,stone:0,metal:0,gem:0,crystal:0}
const known=(P,s,p)=>p&&(!s.fog||P.explored(s,p))
export function profile(r){
  return {hp:r.hp,reach:r.reach,mp:r.mp,heal:r.heal??0,fly:!!r.mobility?.fly,
    damage:Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))}
}
// Only the planning copy is restricted. Products can still be used, and
// money earned during the remainder of this turn remains available.
export function hold(v,cost){
  const gold=v.gold.slice(),stocks=v.eco.stocks.slice()
  gold[0]=Math.max(0,gold[0]-(cost.gold??0))
  stocks[0]={...stocks[0]}
  for(const k of Object.keys(stocks[0]))stocks[0][k]=Math.max(0,stocks[0][k]-(cost[k]??0))
  return {...v,gold,eco:{...v.eco,stocks}}
}
export function taste(x,cost,b){
  const reach=Math.max(0,x.reach-1),weak=b.guards===0&&b.danger
  const power=x.damage+.22*x.hp+3*x.mp+8*reach+5*Number(x.fly)+
    (b.ranged*2<b.army?6*reach:0)+(b.healers?1:5)*Math.min(5,x.heal)+
    (weak?.3*x.hp:0)
  const price=Object.entries(cost).reduce((s,[k,v])=>s+v*(k==='gold'?1:1.5),0)
  return power/Math.pow(4+price,.62)
}
export function offer(P,live,a){
  if(!eligible(live.round,a))return null
  const s=P.v4Visible(live),cap=P.townLimits(s).actions
  if(!s.eco||cap&&s.round<6)return null
  const boss=s.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0)
  if(!boss||boss.transport||boss.z||!known(P,s,boss))return null
  const own=s.units.filter(u=>!u.side&&u.id!==boss.id&&u.hp>0&&!u.z)
  const foes=s.units.filter(u=>u.side&&u.hp>0&&!u.z&&!u.guard&&known(P,s,u))
  const d=P.distance
  const front=own.filter(u=>d(boss,u)<=3&&['armor','line'].includes(P.formation(u)))
  const risk=foes.filter(u=>d(boss,u)<=P.stats(u).mp+P.stats(u).reach)
  const b={round:s.round,players:s.gold.length,cap,fog:!!s.fog,army:own.length,heroes:own.filter(u=>u.hero).length,
    ranged:own.filter(u=>P.stats(u).reach>=2).length,guards:front.length,
    healers:own.filter(u=>P.stats(u).heal>0).length,ready:own.filter(u=>u.mp&&!u.acted).length,
    enemies:foes.length,fronts:new Set(foes.map(u=>u.side)).size,danger:risk.length,
    near:Math.min(30,...foes.map(u=>d(boss,u))),hp:boss.hp/P.stats(boss).hp,evade:P.evasion(s,boss),
    gold:s.gold[0],stocks:{...P.ecoStock(s,0)},points:s.commands?.[0]?.points??0,
    mobility:(s.bag.tailwind??0)+(s.bag.elixir??0),potion:s.bag.potion??0,
    remaining:cap?cap-s.eco.used:0}
  const kinds=P.recruitTypes(s)
  const cell=P.recruitCells(s).filter(p=>known(P,s,p))
    .sort((u,v)=>P.evasion(s,{...boss,...v})-P.evasion(s,{...boss,...u}))[0]
  const hero=a.kind==='hireHero'
  const offers=P.heroOffers({...s,seed:0}).filter(t=>!t.reason&&known(P,s,t.cell))
  const rank=type=>P.stats(P.twilightUnit(s,{type,branch:0,side:0}))
  const entries=[]
  for(const o of offers){
    // Price and class are visible. The generated hero's rolled rank is not used.
    entries.push({action:{kind:'hireHero',hero:o.id},cost:{...o.cost},unit:profile(rank(o.type))})
  }
  if(cell)for(const type of kinds){
    const p=hero?cell:a
    const r=rank(type)
    if(r.cost>s.gold[0])continue
    entries.push({action:{kind:'recruit',type,x:p.x,y:p.y,z:p.z??0},cost:{gold:r.cost},unit:profile(r)})
  }
  const original=entries.find(t=>t.action.kind===a.kind&&(hero?t.action.hero===a.hero:t.action.type===a.type))
  if(!original)return null
  const choices={save:{cost:zero}}
  const other=entries.filter(t=>t!==original)
  const value=t=>taste(t.unit,t.cost,b)
  other.sort((l,r)=>Number(r.action.kind!==a.kind)-Number(l.action.kind!==a.kind)||value(r)-value(l))
  if(other.length)choices.draft=other[0]
  const goods=b.danger&&b.hp<.85?['potion','tailwind','elixir']:['tailwind','elixir','potion']
  for(const type of goods){
    const action={kind:'economy',op:'craft',type}
    const q=P.economy.quote(s,action)
    if(q){choices.supply={action,cost:{...q.cost}};break}
  }
  return {board:b,original:{...original,action:a},choices}
}
export function ledger(M,ctx,intent,decide,record=()=>{}){
  let note,events=[]
  const base=truce(M,{...ctx,notify:e=>events.push(e)},intent,()=>'base')
  return live=>{
    const round=live.round
    let driver=base(live),reserve=null,replan=false
    return {next(v=live){
      events=[]
      const q=reserve?hold(v,reserve):v
      if(replan){driver=ctx.fallback(q);replan=false}
      const a=driver.next(q)
      if(!note&&eligible(round,a)){
        const p=offer(M,v,a)
        if(p){
          const mode=decide(p)
          note={round,mode,proposal:p}
          record(note)
          if(mode!=='base'){
            const chosen=p.choices[mode]
            if(!chosen)throw Error('Missing spending option')
            let action=chosen.action
            if(mode==='save'){
              reserve=p.original.cost
              const budget=hold(v,reserve)
              driver=ctx.fallback(budget)
              action=driver.next(budget)
            }else replan=true
            ctx.notify({round,stage:'ledger',reason:mode,action})
            return action
          }
        }
      }
      for(const e of events)ctx.notify(e)
      return a
    }}
  }
}
