// All five treatments share the current seat's history until this point.
// Delayed decisions see actual armour and the treasury, but not the route
// eventually taken, its outcome or a counterfactual command trace.
import {situation} from './mistvale-evolution-toll-position.mjs'
import {inspect} from './mistvale-evolution-inlet-ground-trio-policy.mjs'
import {make} from './mistvale-evolution-inlet-ground-transfer-learn.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'

export function due(v){
  const c=v.config
  return c.mode==='city'&&c.victory==='eliminate'&&[3,4].includes(c.sides)?(c.townLimits?.actions?5:4):null
}
export function view(M,v){
  if(v.round!==due(v))return null
  const b=situation(M,v)
  if(!b)return null
  const {s,lord,friends}=b,E=M.economy
  const p=inspect(M,b),near=friends.filter(u=>M.distance(u,lord)<=4)
  const shield=u=>['line','armor'].includes(M.formation(u))
  const offers=M.heroOffers(v).filter(t=>!t.hired)
  const stock=M.ecoStock(s,0)
  const short=offers.map(t=>Object.entries(t.cost).reduce((a,[k,n])=>a+Math.max(0,n-
    (k==='gold'?s.gold[0]:stock[k]))*(k==='gold'?1:E.prices(s,k).buy),0))
  const x={players:v.config.sides,limited:!b.open,size:v.config.size,fog:v.config.fog,richness:v.config.richness,
    round:p.round,army:p.army,near:near.length,guards:near.filter(shield).length,
    ranged:near.filter(t=>M.stats(t).reach>=2).length,healers:near.filter(t=>M.stats(t).heal>0).length,
    gold:s.gold[0],income:M.income(s,0),slots:M.recruitCells(v).length,hall:+E.has(s,0,'hall'),
    affordable:offers.filter(t=>!t.reason).length,short:Math.min(40,...short),
    seen:p.foes,contact:p.contact,nearest:Math.min(40,p.nearest),threats:p.threats,exposed:+p.exposed}
  if(!Object.entries(x).every(([k,v])=>['fog','limited'].includes(k)||Number.isFinite(v)))
    throw Error('Incomplete public ground decision')
  return x
}

// Construct inside a protectedView wrapper with one shared base memory.
// The first turn at or past the appointment closes the choice for this seat.
export function launch(M,ctx,base,record,choose){
  let done=false,run=base
  const start=v=>{
    const round=due(v)
    if(!done&&round&&v.round>=round){
      done=true
      const x=view(M,v)
      if(x){
        const arm=choose(x)
        record({stage:'routing',round,arm,x})
        if(arm!=='base')run=make(arm,x.limited)(M,ctx,base,record)
      }
    }
    return run(v)
  }
  return checked(M,ctx,start,e=>record({stage:'reservation',reason:'order',...e}))
}
