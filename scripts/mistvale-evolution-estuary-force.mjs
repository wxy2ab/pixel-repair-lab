// The hot-seat host already strips the fog. Check for another visible lord
// after *every* real order (including a hire, training or level-up). Retain
// the original cursor if the independent fire planner makes no proposal.
import {interrupt,styles} from './mistvale-evolution-estuary-contact.mjs'
import {mobilize} from './mistvale-evolution-estuary-scout.mjs'
import {responses,shelter} from './mistvale-evolution-cairn-shelter.mjs'

const shot=styles.contact.strike
const fast={runner:'fast',until:7,reveal:5}
export const formations={
  anchor:{guard:responses.keep,strike:shot},
  bank:{guard:responses.brace,strike:styles.reserve.strike},
  wing:{march:fast,guard:{...responses.keep,cost:12},strike:shot},
  screen:{march:{...fast,until:5},guard:{...responses.brace,hit:.17,dead:.14,cost:48},invest:36}
}
export function monitor(M,ctx,base,record,q){
  const pass={kind:'end'}
  return live=>{
    if(live.round<q.start||live.round>20||live.config.victory!=='leaders'||M.townLimits(live).actions)return base(live)
    const seen=new Set()
    let fire,driver,count=0,start=0
    return {next(v=live){
      const goals=M.v4Visible(v).units.filter(u=>u.side&&u.type==='leader'&&u.hp>0)
      if(!fire&&goals.some(t=>!seen.has(t.id))){
        start=count
        const tap=event=>ctx.notify({...event,trigger:event.trigger+start})
        const log=x=>record({...x,at:x.at+start})
        fire=interrupt(M,{notify:tap},()=>({next:()=>pass}),log,q)(v)
      }
      for(const t of goals)seen.add(t.id)
      count++
      if(fire){
        const a=fire.next(v)
        if(a!==pass){
          driver=null
          return a
        }
        fire=null
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
// Spend a bounded amount on survival before hostile runners are visible.
// Rank purchases by role, and keep enough liquid wealth for another volley.
export function outfit(M,ctx,base,budget){
  return live=>{
    const {round}=live
    if(round<4||round>12)return base(live)
    const {funds,item,craft,lesson}=M.v11Orders
    const keep=Math.max(70,funds(live)-budget)
    let driver,n=0
    return {next(v=live){
      if(!driver&&n++<12){
        const s=M.v4Visible(v),lord=s.units.find(u=>!u.side&&u.type==='leader')
        if(lord&&funds(s)>keep){
          const wear=!lord.gear&&(M.usable(s,lord,'cloak')?item(lord,'cloak','equip'):!s.bag.cloak&&craft(s,'cloak',keep))
          const a=wear||lesson(s,lord,'vigor',keep)||lord.gear==='cloak'&&lesson(s,lord,'temper',keep)||
            lesson(s,lord,'ironhide',keep)
          if(a){
            ctx.notify({stage:'outfit',action:a,round,why:'protection'})
            return a
          }
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
export function field(M,ctx,base,record,risk,q){
  if(!q)return base
  const contact=q.strike?monitor(M,ctx,base,record,q.strike):base
  const scout=q.march?mobilize(M,ctx,contact,record,q.march):contact
  const spend=q.invest?outfit(M,ctx,scout,q.invest):scout
  const turn=q.guard?shelter(M,ctx,spend,risk,q.guard,record):spend
  return v=>v.config.victory==='leaders'&&!M.townLimits(v).actions?turn(v):base(v)
}
