// Spend no more gold or materials for the rest of this turn. Do not
// alter the bag, command points, legal moves or the real wallet.
import {profile,hold} from './mistvale-evolution-ledger-play.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
export function bank(view){
  return hold(view,{...view.eco.stocks[0],gold:view.gold[0]})
}
const type=a=>a.kind==='recruit'?a.type:a.hero
const same=(a,b)=>a&&b&&a.kind===b.kind&&type(a)===type(b)
export function gap(candidate,own){
  const {unit:u,role,cost}=candidate
  const needRange=own.ranged*2<own.count,needGuard=own.guards*3<own.count
  const armor=role==='armor'||role==='line'
  const price=Object.entries(cost).reduce((s,[k,v])=>s+v*(k==='gold'?1:1.6),0)
  const damage=u.damage+4*Math.max(0,u.reach-1)
  const power=.35*u.hp+damage+.8*u.mp+Number(u.fly)*5
  const complement=armor&&needGuard?18+4*Math.min(3,own.ranged):0
  const aid=!own.healers&&own.guards&&u.heal>0?18+3*u.heal:0
  const distance=needRange&&u.reach>=2?15+4*Math.min(3,own.guards):0
  return (power+complement+aid+distance)/Math.sqrt(price+5)
}
// The same affordable menu is regenerated from the current view even on
// a second visit to this map. Exclude the two orders already tried.
export function roster(P,v,original,draft){
  const s=P.v4Visible(v)
  const known=p=>p&&(!s.fog||P.explored(s,p))
  const line=s.units.filter(u=>!u.side&&u.type!=='leader'&&u.hp>0&&!u.z&&!u.transport)
  const own={count:line.length,guards:line.filter(u=>['armor','line'].includes(P.formation(u))).length,
    ranged:line.filter(u=>P.stats(u).reach>=2).length,healers:line.filter(u=>P.stats(u).heal>0).length}
  const options=[]
  function add(action,kind,price){
    if(same(action,original)||same(action,draft))return
    const u=P.twilightUnit(s,{type:kind,branch:0,side:0})
    const stats=P.stats(u),cost=price??{gold:stats.cost}
    if(cost.gold>s.gold[0])return
    const o={action,cost,unit:profile(stats),role:P.formation(u)}
    options.push({...o,score:gap(o,own)})
  }
  for(const t of P.heroOffers({...s,seed:0}))if(!t.reason&&known(t.cell))
    add({kind:'hireHero',hero:t.id},t.type,{...t.cost})
  const cell=original.kind==='recruit'?original:P.recruitCells(s).find(known)
  if(cell)for(const t of P.recruitTypes(s))
    add({kind:'recruit',type:t,x:cell.x,y:cell.y,z:cell.z??0},t)
  options.sort((a,b)=>b.score-a.score)
  return {own,options}
}
export function change(M,ctx,intent,point,mode,record){
  let events=[],used=false
  const normal=truce(M,{...ctx,notify:e=>events.push(e)},intent,()=>'base')
  return live=>{
    const round=live.round
    let driver=normal(live),held=false,replan=false,step=0
    return {next(v=live){
      events=[]
      if(replan){driver=ctx.fallback(v);replan=false}
      const a=driver.next(held?bank(v):v)
      if(!used&&round===point.round&&step++===point.step){
        if(!same(a,point.action))throw Error('Stale roster proposal')
        used=true
        const menu=roster(M,v,a,point.draft)
        const pick=mode==='bank'?null:menu.options[0]
        record({round,mode,menu})
        if(pick){
          replan=true
          ctx.notify({round,stage:'roster',reason:mode,action:pick.action})
          return pick.action
        }
        if(mode==='bank'){
          held=true
          const restricted=bank(v)
          driver=ctx.fallback(restricted)
          const action=driver.next(restricted)
          ctx.notify({round,stage:'roster',reason:mode,action})
          return action
        }
      }
      for(const e of events)ctx.notify(e)
      return a
    }}
  }
}
